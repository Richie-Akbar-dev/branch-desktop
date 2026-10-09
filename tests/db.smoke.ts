/**
 * Uji asap lapisan database — dijalankan TANPA Rust/Tauri.
 *
 * Fungsinya membuktikan kontrak yang paling sering patah:
 *   1. Keempat file migrasi (0001..0004) berjalan urut tanpa error pada SQLite asli.
 *   2. Skema Drizzle di `src/db/schema.ts` cocok dengan hasil migrasi —
 *      kalau ada kolom yang tidak ada, query Drizzle akan gagal di sini.
 *   3. Perilaku baru versi 0.2.0 bekerja di tingkat SQL:
 *      - migrasi 0004 menyalin `is_favorite` lama ke `is_pinned`
 *      - insert/update map dengan `isPinned` berhasil
 *      - `parentsFirst` (yang dipakai restoreNodes/restoreMap saat Ctrl+Z)
 *        membuat insert cabang tidak ditolak foreign key
 *      - ON DELETE CASCADE menghapus cabang ketika map dihapus
 *
 * Jalankan: npm run test:db
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import initSqlJs from "sql.js";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import * as schema from "../src/db/schema";

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = resolve(here, "../src-tauri/migrations");

const MIGRATION_FILES = [
  "0001_initial.sql",
  "0002_folders_and_flags.sql",
  "0003_maps_color.sql",
  "0004_maps_pinned.sql",
];

let failures = 0;
function check(name: string, ok: boolean, detail?: string) {
  if (ok) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  const SQL = await initSqlJs();
  const raw = new SQL.Database();

  // ── 1. Terapkan migrasi urut, sama seperti db.rs ─────────────────────
  for (const file of MIGRATION_FILES) {
    if (file === "0004_maps_pinned.sql") {
      // Simulasikan pengguna lama: map dengan favorit SEBELUM 0004 berjalan.
      raw.run(
        "INSERT INTO maps (id, title, summary, is_favorite, is_archived, created_at, updated_at) " +
          "VALUES ('m-fav', 'Map Lama Favorit', '', 1, 0, 1, 1)",
      );
    }
    const text = readFileSync(resolve(migrationsDir, file), "utf8");
    raw.run(text);
  }
  check("semua migrasi 0001–0004 berjalan tanpa error", true);

  // Satu koneksi sama terus → pragma foreign_keys berlaku untuk seluruh uji.
  raw.run("PRAGMA foreign_keys = ON;");

  // ── 2. Salin fungsi execute yang dipakai jembatan Drizzle ────────────
  const exec = (statement: string, params: unknown[] = []) => {
    const normalized = params.map((p) =>
      typeof p === "boolean" ? (p ? 1 : 0) : p,
    ) as (string | number | null | Uint8Array)[];
    const stmt = raw.prepare(statement);
    try {
      stmt.bind(normalized);
      const rows: unknown[][] = [];
      while (stmt.step()) rows.push(stmt.get() as unknown[]);
      return rows;
    } finally {
      stmt.free();
    }
  };

  // Bentuk proxy sama persis dengan src/db/client.ts: baris posisional.
  const db = drizzle(
    async (statement, params, method) => {
      const rows = exec(statement, params);
      if (method === "run") return { rows: [] };
      if (method === "get") return { rows: rows.slice(0, 1) };
      return { rows };
    },
    { schema },
  );

  // ── 3. Favorit lama tersalin ke pin saat migrasi 0004 ────────────────
  const [favRow] = exec("SELECT is_pinned FROM maps WHERE id = 'm-fav'");
  check("migrasi 0004 menyalin is_favorite lama ke is_pinned", favRow?.[0] === 1);

  // ── 4. CRUD map dengan kolom isPinned (kontrak schema.ts ↔ migrasi) ──
  const now = Date.now();
  await db.insert(schema.maps).values({
    id: "m-1",
    title: "Peta Baru",
    summary: "",
    isPinned: true,
    folderId: null,
    color: "#c98a5b",
    createdAt: now,
    updatedAt: now,
  });
  const inserted = await db
    .select()
    .from(schema.maps)
    .where(eq(schema.maps.id, "m-1"));
  check("insert map dengan isPinned berhasil", inserted.length === 1);
  check("isPinned terbaca kembali sebagai boolean true", inserted[0].isPinned === true);

  await db
    .update(schema.maps)
    .set({ isPinned: false, updatedAt: Date.now() })
    .where(eq(schema.maps.id, "m-1"));
  const updated = await db.select().from(schema.maps).where(eq(schema.maps.id, "m-1"));
  check("update isPinned berhasil", updated[0].isPinned === false);

  const ordered = await db.select().from(schema.maps).orderBy(desc(schema.maps.updatedAt));
  check("select maps dengan orderBy berjalan", ordered.length >= 1);

  // ── 5. Cabang + kaskade ─────────────────────────────────────────────
  const node = (id: string, parentId: string | null, order: number) => ({
    id,
    mapId: "m-1",
    parentId,
    title: id,
    body: "",
    color: null,
    x: 0,
    y: 0,
    sortOrder: order,
    isCollapsed: false,
    bodyHidden: false,
    pinned: false,
    version: 1,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(schema.nodes).values([
    node("n-root", null, 0),
    node("n-child", "n-root", 1),
    node("n-grand", "n-child", 2),
  ]);
  const kids = await db.select().from(schema.nodes).where(eq(schema.nodes.mapId, "m-1"));
  check("insert tiga cabang bertingkat berhasil", kids.length === 3);

  // ── 6. parentsFirst: induk harus masuk dulu, baru anaknya ───────────
  //    Ini meniru restoreNodes() saat Ctrl+Z. Dengan foreign_keys ON,
  //    insert anak sebelum induk akan DITOLAK SQLite. Memakai map kedua
  //    supaya tidak ikut terhapus oleh uji kaskade di atas.
  await db.insert(schema.maps).values({
    id: "m-2",
    title: "Peta Restore",
    summary: "",
    isPinned: false,
    folderId: null,
    color: null,
    createdAt: now,
    updatedAt: now,
  });
  const restoreNode = (id: string, parentId: string | null, order: number) => ({
    ...node(id, parentId, order),
    mapId: "m-2",
  });
  const shuffled = [
    restoreNode("r-grand", "r-child", 2),
    restoreNode("r-root", null, 0),
    restoreNode("r-child", "r-root", 1),
  ];
  // Terapkan parentsFirst secara lokal (logika sama dengan repo.ts).
  const parentsFirst = (list: Array<ReturnType<typeof restoreNode>>) => {
    const ids = new Set(list.map((n) => n.id));
    const placed = new Set<string>();
    const out: typeof shuffled = [];
    let remaining = [...list];
    while (remaining.length) {
      const ready = remaining.filter(
        (n) => !n.parentId || !ids.has(n.parentId) || placed.has(n.parentId),
      );
      const batch = ready.length ? ready : remaining;
      for (const n of batch) {
        out.push(n);
        placed.add(n.id);
      }
      remaining = remaining.filter((n) => !placed.has(n.id));
    }
    return out;
  };

  let restoreOk = true;
  let restoreError = "";
  try {
    await db.insert(schema.nodes).values(parentsFirst(shuffled).map((n) => ({ ...n, id: n.id })));
  } catch (err) {
    restoreOk = false;
    restoreError = String(err);
  }
  check("restore (parentsFirst) tidak ditolak foreign key", restoreOk, restoreError);

  const restored = await db
    .select()
    .from(schema.nodes)
    .where(inArray(schema.nodes.id, ["r-root", "r-child", "r-grand"]))
    .orderBy(asc(schema.nodes.sortOrder));
  check("ketiga cabang hasil restore terbaca utuh", restored.length === 3);

  // ── 7. CASCADE: hapus map menghapus seluruh cabangnya ───────────────
  await db.delete(schema.maps).where(eq(schema.maps.id, "m-1"));
  const orphan = await db.select().from(schema.nodes).where(eq(schema.nodes.mapId, "m-1"));
  check("ON DELETE CASCADE membersihkan cabang saat map dihapus", orphan.length === 0);

  // ── 8. Tag & pengaturan ─────────────────────────────────────────────
  await db.insert(schema.tags).values({ id: "t-1", name: "penting", color: "#8b8b8b" });
  await db
    .insert(schema.nodeTags)
    .values({ nodeId: "r-root", tagId: "t-1" });
  const tagRows = await db
    .select({ nodeId: schema.nodeTags.nodeId, name: schema.tags.name })
    .from(schema.nodeTags)
    .innerJoin(schema.tags, eq(schema.tags.id, schema.nodeTags.tagId));
  check("relasi node_tags ↔ tags terbaca", tagRows.length === 1 && tagRows[0].name === "penting");

  await db
    .insert(schema.settings)
    .values({ key: "theme", value: "dark" })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: "dark" } });
  await db
    .insert(schema.settings)
    .values({ key: "theme", value: "light" })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: "light" } });
  const setting = await db.select().from(schema.settings).where(eq(schema.settings.key, "theme"));
  check("upsert pengaturan (tema) hanya menyimpan satu baris", setting.length === 1 && setting[0].value === "light");

  // ── 9. version naik lewat SQL, seperti updateNode ───────────────────
  await db
    .update(schema.nodes)
    .set({ title: "diubah", version: sql`${schema.nodes.version} + 1` })
    .where(eq(schema.nodes.id, "r-root"));
  const bumped = await db.select().from(schema.nodes).where(eq(schema.nodes.id, "r-root"));
  check("kolom version naik lewat SQL", bumped[0].version === 2);

  console.log(
    failures === 0
      ? "\nSemua uji asap database LULUS ✅"
      : `\n${failures} uji GAGAL ❌`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("Uji asap gagal dijalankan:", err);
  process.exit(1);
});
