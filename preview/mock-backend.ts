/**
 * Backend tiruan UNTUK PRATINJAU PERAMBAN SAJA — tidak dipakai aplikasi asli.
 *
 * Aplikasi branch berbicara ke Rust lewat `invoke("db_query", ...)`. Di
 * pratinjau peramban tidak ada Rust, jadi file ini meniru perilaku
 * `src-tauri/src/db.rs` di atas SQLite in-memory (sql.js), memakai `mockIPC`
 * resmi dari @tauri-apps/api. Aplikasi React-nya sendiri 100% kode asli.
 */
import initSqlJs, { type Database } from "sql.js";
// Vite menyajikan berkas wasm sebagai aset.
// @ts-expect-error — impor ?url tidak punya deklarasi tipe bawaan
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { mockIPC } from "@tauri-apps/api/mocks";

import m0001 from "../src-tauri/migrations/0001_initial.sql?raw";
import m0002 from "../src-tauri/migrations/0002_folders_and_flags.sql?raw";
import m0003 from "../src-tauri/migrations/0003_maps_color.sql?raw";
import m0004 from "../src-tauri/migrations/0004_maps_pinned.sql?raw";

const MIGRATIONS: Array<[string, string]> = [
  ["0001_initial", m0001],
  ["0002_folders_and_flags", m0002],
  ["0003_maps_color", m0003],
  ["0004_maps_pinned", m0004],
];

let db: Database | null = null;

/** Meniru json_to_sql di db.rs: boolean jadi 0/1. */
function toSqlite(value: unknown): number | string | null | Uint8Array {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number" || typeof value === "string") return value;
  return JSON.stringify(value);
}

/** Meniru db_query di db.rs: baris dikembalikan sebagai array POSISIONAL. */
function runQuery(sqlText: string, params: unknown[]): unknown[][] {
  if (!db) throw new Error("database belum dibuka");
  const statement = db.prepare(sqlText);
  try {
    statement.bind(params.map(toSqlite));
    const rows: unknown[][] = [];
    while (statement.step()) rows.push(statement.get() as unknown[]);
    return rows;
  } finally {
    statement.free();
  }
}

/** Meniru migrate() di db.rs: tercatat di schema_migrations, append-only. */
function migrate(): number {
  if (!db) throw new Error("database belum dibuka");
  db.run(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY NOT NULL, applied_at INTEGER NOT NULL)",
  );
  let applied = 0;
  for (const [version, text] of MIGRATIONS) {
    const rows = runQuery("SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = ?1)", [version]);
    if (rows[0]?.[0] === 1) continue;
    db.run("BEGIN");
    try {
      db.run(text);
      db.run("INSERT INTO schema_migrations (version, applied_at) VALUES (?1, ?2)", [version, Date.now()]);
      db.run("COMMIT");
      applied += 1;
    } catch (cause) {
      db.run("ROLLBACK");
      throw new Error(`migrasi ${version} gagal: ${String(cause)}`);
    }
  }
  return applied;
}

/** Satu map contoh supaya pratinjau langsung ada isinya. */
function seedDemo() {
  if (!db) return;
  const now = Date.now();
  const already = runQuery("SELECT COUNT(*) FROM maps", []);
  if ((already[0]?.[0] ?? 0) > 0) return;

  const mapId = crypto.randomUUID();
  db.run(
    "INSERT INTO maps (id, title, summary, is_pinned, color, created_at, updated_at) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?5)",
    [mapId, "Rencana Kedai Kopi", "Contoh peta untuk pratinjau — boleh dihapus.", "#c98a5b", now],
  );

  const ids = {
    root: crypto.randomUUID(),
    lokasi: crypto.randomUUID(),
    menu: crypto.randomUUID(),
    budget: crypto.randomUUID(),
  };
  const insertNode = (id: string, parentId: string | null, title: string, body: string, order: number) => {
    db!.run(
      "INSERT INTO nodes (id, map_id, parent_id, title, body, color, x, y, sort_order, created_at, updated_at) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, 0, ?7, ?8, ?8)",
      [id, mapId, parentId, title, body, "#c98a5b", order, now],
    );
  };
  insertNode(ids.root, null, "Ide Pusat", "<p>Semua rencana dimulai dari sini.</p>", 0);
  insertNode(ids.lokasi, ids.root, "Lokasi", "<p>Dekat kampus, ramai sore hari.</p>", 1);
  insertNode(ids.menu, ids.root, "Menu", "<p>Kopi susu, teh, dan camilan.</p>", 2);
  insertNode(ids.budget, ids.root, "Anggaran", "", 3);
}

/** Pasang backend tiruan SEBELUM aplikasi React dimuat. */
export async function installMockBackend(): Promise<void> {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  db = new SQL.Database();
  db.run("PRAGMA foreign_keys = ON;");
  migrate();
  seedDemo();

  mockIPC((cmd, args) => {
    switch (cmd) {
      case "db_init":
        return 0; // migrasi sudah dijalankan saat backend dipasang
      case "db_path":
        return "(pratinjau peramban — database in-memory)";
      case "db_query": {
        const { sql, params } = args as { sql: string; params: unknown[] };
        if (!sql.trim()) return [];
        return runQuery(sql, params ?? []);
      }
      default:
        throw new Error(`perintah tidak dikenal di pratinjau: ${cmd}`);
    }
  });
}
