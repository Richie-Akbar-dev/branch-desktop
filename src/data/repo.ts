/**
 * WorkspaceRepository — SATU-SATUNYA pintu masuk ke data.
 *
 * Aturan yang saya sarankan kamu pegang seumur proyek ini:
 *   Komponen UI tidak boleh mengimpor `db` atau tabel Drizzle secara langsung.
 *   Semuanya lewat repo ini.
 *
 * Kenapa? Karena di sinilah kamu nanti menempelkan sinkronisasi. Saat nanti kamu
 * menambahkan server, kamu cukup membuat `SyncedRepository` yang memanggil
 * `LocalRepository` lalu mengantre perubahan untuk dikirim. Kanvas, dasbor,
 * outline, pencarian, ekspor — tidak satu pun perlu diubah.
 */
import { and, asc, desc, eq, inArray, isNull, or, sql, type SQL } from "drizzle-orm";

/**
 * Pencarian "mengandung teks" yang aman. Karakter `%`, `_` dan `\` yang diketik
 * pengguna dicocokkan apa adanya, bukan sebagai wildcard. Klausa ESCAPE wajib
 * ditulis, karena LIKE di SQLite tidak punya escape bawaan.
 */
function containsText(column: unknown, needle: string): SQL {
  const escaped = needle.replace(/[\\%_]/g, (char) => "\\" + char);
  return sql`${column} LIKE ${"%" + escaped + "%"} ESCAPE '\\'`;
}
import { db } from "@/db/client";
import { folders, maps, nodeTags, nodes, settings, tags } from "@/db/schema";
import type { Folder, IdeaMap, IdeaNode, MapFilter, SearchHit, Tag } from "./types";

export function newId(): string {
  return crypto.randomUUID();
}

const now = () => Date.now();

/** Warna default untuk folder, map, dan cabang baru. */
export const PALETTE = [
  "#c98a5b",
  "#7c9cff",
  "#7fbf7f",
  "#e0b64f",
  "#c77fc7",
  "#6fb3b8",
  "#d9826b",
];

export function colorFor(index: number): string {
  return PALETTE[index % PALETTE.length];
}

export class LocalRepository {
  // --------------------------------------------------------------- Folder

  async listFolders(): Promise<Folder[]> {
    const rows = await db.select().from(folders).orderBy(asc(folders.sortOrder), asc(folders.name));
    return rows.map(toFolder);
  }

  async createFolder(input: { name: string; parentId?: string | null; color?: string }): Promise<Folder> {
    const timestamp = now();
    const existing = await this.listFolders();
    const row = {
      id: newId(),
      name: input.name.trim() || "Folder",
      color: input.color ?? colorFor(existing.length),
      parentId: input.parentId ?? null,
      sortOrder: existing.length,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.insert(folders).values(row);
    return toFolder(row);
  }

  async updateFolder(
    id: string,
    patch: Partial<Pick<Folder, "name" | "color" | "parentId" | "sortOrder">>,
  ): Promise<void> {
    await db
      .update(folders)
      .set({ ...patch, updatedAt: now() })
      .where(eq(folders.id, id));
  }

  /**
   * Menghapus folder. Map di dalamnya TIDAK ikut terhapus — mereka hanya pindah
   * ke folder induknya (atau ke akar). Menghapus folder tidak boleh menghapus
   * pekerjaan orang.
   */
  async deleteFolder(id: string): Promise<void> {
    const [folder] = await db.select().from(folders).where(eq(folders.id, id)).limit(1);
    if (!folder) return;
    // Map DAN sub-folder dinaikkan ke induk folder yang dihapus. Tanpa langkah
    // kedua, sub-folder menunjuk ke folder yang sudah tidak ada dan menghilang
    // dari tampilan.
    const parent = folder.parentId ?? null;
    await db.update(maps).set({ folderId: parent }).where(eq(maps.folderId, id));
    await db.update(folders).set({ parentId: parent }).where(eq(folders.parentId, id));
    await db.delete(folders).where(eq(folders.id, id));
  }

  // ----------------------------------------------------------------- Maps

  async listMaps(filter: MapFilter = {}): Promise<IdeaMap[]> {
    const conditions = [eq(maps.isArchived, filter.archived ?? false)];
    if (filter.favorite !== undefined) conditions.push(eq(maps.isFavorite, filter.favorite));

    let rows = await db
      .select()
      .from(maps)
      .where(and(...conditions))
      .orderBy(desc(maps.updatedAt));

    if (filter.folderId !== undefined) {
      rows = rows.filter((row) => (row.folderId ?? null) === (filter.folderId || null));
    }

    if (filter.tagId) {
      const allowed = await db
        .selectDistinct({ mapId: nodes.mapId })
        .from(nodeTags)
        .innerJoin(nodes, eq(nodes.id, nodeTags.nodeId))
        .where(eq(nodeTags.tagId, filter.tagId));
      const allowedIds = new Set(allowed.map((row) => row.mapId));
      rows = rows.filter((row) => allowedIds.has(row.id));
    }

    return rows.map(toIdeaMap);
  }

  /** Seluruh map, termasuk yang diarsipkan — dipakai agar dasbor tidak perlu bolak-balik. */
  async listAllMaps(): Promise<IdeaMap[]> {
    const rows = await db.select().from(maps).orderBy(desc(maps.updatedAt));
    return rows.map(toIdeaMap);
  }

  async getMap(id: string): Promise<IdeaMap | null> {
    const [row] = await db.select().from(maps).where(eq(maps.id, id)).limit(1);
    return row ? toIdeaMap(row) : null;
  }

  /**
   * Membuat map baru.
   *
   * `createdAt` / `updatedAt` / `isFavorite` hanya diisi oleh data contoh:
   * waktu yang berbeda-beda membuat urutan "Terakhir diubah" langsung terlihat
   * sejak aplikasi pertama dibuka, bukan tampak seperti tidak bekerja.
   */
  async createMap(input: {
    title: string;
    summary?: string;
    isSample?: boolean;
    folderId?: string | null;
    color?: string;
    isFavorite?: boolean;
    createdAt?: number;
    updatedAt?: number;
  }): Promise<IdeaMap> {
    const timestamp = now();
    const total = await db.select({ id: maps.id }).from(maps);
    const row = {
      id: newId(),
      title: input.title.trim() || "Untitled map",
      summary: input.summary ?? "",
      isFavorite: input.isFavorite ?? false,
      isArchived: false,
      isSample: input.isSample ?? false,
      folderId: input.folderId ?? null,
      color: input.color ?? colorFor(total.length),
      // Map baru dianggap baru dibuka, jadi langsung berada di urutan paling atas.
      lastOpenedAt: timestamp,
      createdAt: input.createdAt ?? timestamp,
      updatedAt: input.updatedAt ?? timestamp,
    };
    await db.insert(maps).values(row);
    return toIdeaMap(row);
  }

  /** Mencatat bahwa map dibuka. Dipakai untuk urutan "paling baru dibuka". */
  async markOpened(id: string): Promise<void> {
    await db.update(maps).set({ lastOpenedAt: now() }).where(eq(maps.id, id));
  }

  async updateMap(
    id: string,
    patch: Partial<
      Pick<IdeaMap, "title" | "summary" | "isFavorite" | "isArchived" | "folderId" | "color">
    >,
  ): Promise<void> {
    await db
      .update(maps)
      .set({ ...patch, updatedAt: now() })
      .where(eq(maps.id, id));
  }

  /** Menghapus map sekaligus seluruh cabangnya (ON DELETE CASCADE). */
  async deleteMap(id: string): Promise<void> {
    await db.delete(maps).where(eq(maps.id, id));
  }

  async deleteSampleMaps(): Promise<number> {
    const rows = await db.select({ id: maps.id }).from(maps).where(eq(maps.isSample, true));
    if (rows.length === 0) return 0;
    await db.delete(maps).where(eq(maps.isSample, true));
    return rows.length;
  }

  async hasSampleMaps(): Promise<boolean> {
    const rows = await db
      .select({ id: maps.id })
      .from(maps)
      .where(eq(maps.isSample, true))
      .limit(1);
    return rows.length > 0;
  }

  /**
   * Menyalin map beserta seluruh cabang dan penjelasannya.
   * Penting: id cabang HARUS dibuat ulang, dan parent_id dipetakan ke id baru.
   * Kalau ini salah, hasil duplikatnya akan menunjuk ke cabang milik map asli.
   */
  async duplicateMap(id: string, suffix = "(copy)"): Promise<IdeaMap | null> {
    const source = await this.getMap(id);
    if (!source) return null;

    const sourceNodes = await this.listNodes(id);
    const timestamp = now();
    const idMap = new Map<string, string>();
    for (const node of sourceNodes) idMap.set(node.id, newId());

    const copy: IdeaMap = {
      ...source,
      id: newId(),
      title: `${source.title} ${suffix}`,
      isSample: false,
      isFavorite: false,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await db.transaction(async (tx) => {
      await tx.insert(maps).values(copy);
      if (sourceNodes.length === 0) return;

      await tx.insert(nodes).values(
        sourceNodes.map((node) => ({
          id: idMap.get(node.id)!,
          mapId: copy.id,
          parentId: node.parentId ? (idMap.get(node.parentId) ?? null) : null,
          title: node.title,
          body: node.body,
          color: node.color,
          x: node.x,
          y: node.y,
          sortOrder: node.sortOrder,
          isCollapsed: node.isCollapsed,
          bodyHidden: node.bodyHidden,
          pinned: node.pinned,
          version: 1,
          createdAt: timestamp,
          updatedAt: timestamp,
        })),
      );

      const links = await tx
        .select()
        .from(nodeTags)
        .where(inArray(nodeTags.nodeId, sourceNodes.map((node) => node.id)));

      if (links.length > 0) {
        await tx.insert(nodeTags).values(
          links.map((link) => ({
            nodeId: idMap.get(link.nodeId)!,
            tagId: link.tagId,
          })),
        );
      }
    });

    return copy;
  }

  // ---------------------------------------------------------------- Nodes

  async listNodes(mapId: string): Promise<IdeaNode[]> {
    const rows = await db
      .select()
      .from(nodes)
      .where(eq(nodes.mapId, mapId))
      .orderBy(asc(nodes.sortOrder), asc(nodes.createdAt));
    return rows.map(toIdeaNode);
  }

  /**
   * Seluruh cabang dari seluruh map, sekaligus.
   *
   * Untuk aplikasi satu orang di satu laptop, memuat semuanya di awal jauh lebih
   * sederhana daripada mengambil per map — dan menghilangkan seluruh kelas bug
   * "data belum termuat". Jumlah datanya kecil, jadi tidak ada alasan menghemat.
   */
  async listAllNodes(): Promise<IdeaNode[]> {
    const rows = await db
      .select()
      .from(nodes)
      .orderBy(asc(nodes.sortOrder), asc(nodes.createdAt));
    return rows.map(toIdeaNode);
  }

  async getNode(id: string): Promise<IdeaNode | null> {
    const [row] = await db.select().from(nodes).where(eq(nodes.id, id)).limit(1);
    return row ? toIdeaNode(row) : null;
  }

  async getRootNode(mapId: string): Promise<IdeaNode | null> {
    const [row] = await db
      .select()
      .from(nodes)
      .where(and(eq(nodes.mapId, mapId), isNull(nodes.parentId)))
      .limit(1);
    return row ? toIdeaNode(row) : null;
  }

  async createNode(input: {
    mapId: string;
    parentId: string | null;
    title?: string;
    body?: string;
    color?: string | null;
    x?: number;
    y?: number;
  }): Promise<IdeaNode> {
    const timestamp = now();
    const siblings = await db
      .select({ max: sql<number | null>`max(${nodes.sortOrder})` })
      .from(nodes)
      .where(eq(nodes.mapId, input.mapId));

    const row = {
      id: newId(),
      mapId: input.mapId,
      parentId: input.parentId,
      title: input.title ?? "",
      body: input.body ?? "",
      color: input.color ?? null,
      x: input.x ?? 0,
      y: input.y ?? 0,
      sortOrder: (siblings[0]?.max ?? 0) + 1,
      isCollapsed: false,
      bodyHidden: false,
      pinned: false,
      version: 1,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await db.insert(nodes).values(row);
    await this.touchMap(input.mapId, timestamp);
    return toIdeaNode(row);
  }

  async updateNode(
    id: string,
    patch: Partial<
      Pick<
        IdeaNode,
        | "title"
        | "body"
        | "color"
        | "x"
        | "y"
        | "sortOrder"
        | "isCollapsed"
        | "bodyHidden"
        | "pinned"
        | "parentId"
      >
    >,
  ): Promise<void> {
    const updatedAt = now();
    await db
      .update(nodes)
      .set({
        ...patch,
        updatedAt,
        // `version` naik di database, bukan di UI. Kalau dua jendela menyunting
        // bersamaan, penghitungnya tetap benar.
        version: sql`${nodes.version} + 1`,
      })
      .where(eq(nodes.id, id));

    const node = await this.getNode(id);
    if (node) await this.touchMap(node.mapId, updatedAt);
  }

  /** Menyimpan posisi beberapa kartu sekaligus setelah ditarik pengguna. */
  /**
   * Menyimpan posisi kartu di kanvas.
   *
   * `pinned = true` untuk kartu yang DITARIK pengguna: posisinya dikunci supaya
   * tata letak otomatis tidak memindahkannya lagi. Untuk hasil tombol "Susun
   * ulang", nilainya `false` — kalau tidak, semua kartu akan dianggap hasil
   * tarikan dan tata letak berikutnya tidak pernah bisa merapikannya.
   */
  async savePositions(
    positions: Array<{ id: string; x: number; y: number }>,
    pinned = true,
  ): Promise<void> {
    for (const item of positions) {
      await db.update(nodes).set({ x: item.x, y: item.y, pinned }).where(eq(nodes.id, item.id));
    }
  }

  /**
   * Memulihkan cabang yang baru dihapus (untuk Ctrl+Z), dengan id dan isi yang sama.
   * `items` harus diurutkan dari induk ke anak, karena parent_id merujuk ke baris lain.
   */
  async restoreNodes(items: IdeaNode[]): Promise<void> {
    if (items.length === 0) return;
    for (const node of items) {
      await db.insert(nodes).values({ ...node });
    }
    await this.touchMap(items[0].mapId, now());
  }

  async deleteNode(id: string): Promise<void> {
    const node = await this.getNode(id);
    await db.delete(nodes).where(eq(nodes.id, id));
    if (node) await this.touchMap(node.mapId, now());
  }

  /**
   * Memindahkan cabang ke induk lain.
   * Menolak perpindahan yang akan membuat lingkaran (memindahkan sebuah cabang
   * ke dalam anak-cucunya sendiri) — kalau lolos, kanvas akan menggantung dan
   * tak ada lagi cara memperbaikinya lewat antarmuka.
   */
  async moveNode(id: string, newParentId: string | null): Promise<void> {
    if (id === newParentId) throw new Error("Tidak bisa memindahkan cabang ke dirinya sendiri.");

    const node = await this.getNode(id);
    if (!node) throw new Error("Cabang tidak ditemukan.");

    if (newParentId) {
      const parent = await this.getNode(newParentId);
      if (!parent) throw new Error("Induk tujuan tidak ditemukan.");
      if (parent.mapId !== node.mapId) {
        throw new Error("Tidak bisa memindahkan cabang ke map yang berbeda.");
      }
      const siblings = await this.listNodes(node.mapId);
      if (descendants(siblings, id).has(newParentId)) {
        throw new Error("Tidak bisa memindahkan cabang ke dalam cabang turunannya sendiri.");
      }
    }

    const updatedAt = now();
    await db
      .update(nodes)
      .set({ parentId: newParentId, updatedAt, version: sql`${nodes.version} + 1` })
      .where(eq(nodes.id, id));
    await this.touchMap(node.mapId, updatedAt);
  }

  private async touchMap(mapId: string, timestamp: number): Promise<void> {
    await db.update(maps).set({ updatedAt: timestamp }).where(eq(maps.id, mapId));
  }

  // ------------------------------------------------------------- Pencarian

  async search(query: string, limit = 60): Promise<SearchHit[]> {
    const needle = query.trim();
    if (needle.length === 0) return [];

    const rows = await db
      .select({
        mapId: nodes.mapId,
        mapTitle: maps.title,
        nodeId: nodes.id,
        nodeTitle: nodes.title,
        body: nodes.body,
      })
      .from(nodes)
      .innerJoin(maps, eq(maps.id, nodes.mapId))
      .where(or(containsText(nodes.title, needle), containsText(nodes.body, needle)))
      .orderBy(desc(nodes.updatedAt))
      .limit(limit);

    const hits: SearchHit[] = rows.map((row) => {
      const inTitle = row.nodeTitle.toLowerCase().includes(needle.toLowerCase());
      return {
        mapId: row.mapId,
        mapTitle: row.mapTitle,
        nodeId: row.nodeId,
        nodeTitle: row.nodeTitle,
        snippet: buildSnippet(stripHtml(row.body), needle),
        matchedIn: inTitle ? "title" : "body",
      };
    });

    const tagMatches = await this.searchByTag(needle, limit - hits.length);
    return [...hits, ...tagMatches].slice(0, limit);
  }

  private async searchByTag(needle: string, remaining: number): Promise<SearchHit[]> {
    if (remaining <= 0) return [];

    const matched = await db.select().from(tags).where(containsText(tags.name, needle)).limit(20);
    if (matched.length === 0) return [];

    const rows = await db
      .select({
        mapId: nodes.mapId,
        mapTitle: maps.title,
        nodeId: nodes.id,
        nodeTitle: nodes.title,
        tagName: tags.name,
      })
      .from(nodeTags)
      .innerJoin(nodes, eq(nodes.id, nodeTags.nodeId))
      .innerJoin(maps, eq(maps.id, nodes.mapId))
      .innerJoin(tags, eq(tags.id, nodeTags.tagId))
      .where(inArray(tags.id, matched.map((tag) => tag.id)))
      .limit(remaining);

    return rows.map((row) => ({
      mapId: row.mapId,
      mapTitle: row.mapTitle,
      nodeId: row.nodeId,
      nodeTitle: row.nodeTitle,
      snippet: `Tag: ${row.tagName}`,
      matchedIn: "tag" as const,
    }));
  }

  // ------------------------------------------------------------------ Tags

  async listTags(): Promise<Tag[]> {
    const rows = await db.select().from(tags).orderBy(asc(tags.name));
    return rows.map((row) => ({ id: row.id, name: row.name, color: row.color }));
  }

  /** Tag per cabang untuk SEMUA map, dalam satu query. Dipakai saat aplikasi dibuka. */
  async tagMapAll(): Promise<Record<string, string[]>> {
    const rows = await db
      .select({ nodeId: nodeTags.nodeId, name: tags.name })
      .from(nodeTags)
      .innerJoin(tags, eq(tags.id, nodeTags.tagId));

    const out: Record<string, string[]> = {};
    for (const row of rows) {
      (out[row.nodeId] ??= []).push(row.name);
    }
    return out;
  }

  /** Tag per cabang untuk SATU map, dalam satu query — bukan satu query per cabang. */
  async tagMapForMap(mapId: string): Promise<Record<string, string[]>> {
    const rows = await db
      .select({ nodeId: nodeTags.nodeId, name: tags.name })
      .from(nodeTags)
      .innerJoin(nodes, eq(nodes.id, nodeTags.nodeId))
      .innerJoin(tags, eq(tags.id, nodeTags.tagId))
      .where(eq(nodes.mapId, mapId));

    const out: Record<string, string[]> = {};
    for (const row of rows) {
      (out[row.nodeId] ??= []).push(row.name);
    }
    return out;
  }

  async tagIdsForNode(nodeId: string): Promise<string[]> {
    const rows = await db
      .select({ tagId: nodeTags.tagId })
      .from(nodeTags)
      .where(eq(nodeTags.nodeId, nodeId));
    return rows.map((row) => row.tagId);
  }

  /** Mengganti seluruh tag sebuah cabang. Nama tag dibuat otomatis bila baru. */
  async setNodeTags(nodeId: string, names: string[]): Promise<void> {
    const clean = [...new Set(names.map((name) => name.trim()).filter(Boolean))];

    await db.transaction(async (tx) => {
      await tx.delete(nodeTags).where(eq(nodeTags.nodeId, nodeId));
      if (clean.length === 0) return;

      for (const name of clean) {
        await tx.insert(tags).values({ id: newId(), name, color: "#8b8b8b" }).onConflictDoNothing();
      }

      const existing = await tx.select().from(tags).where(inArray(tags.name, clean));
      if (existing.length === 0) return;

      await tx
        .insert(nodeTags)
        .values(existing.map((tag) => ({ nodeId, tagId: tag.id })))
        .onConflictDoNothing();
    });
  }

  // --------------------------------------------------------------- Setting

  async getSetting(key: string): Promise<string | null> {
    const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
    return row?.value ?? null;
  }

  async setSetting(key: string, value: string): Promise<void> {
    await db
      .insert(settings)
      .values({ key, value })
      .onConflictDoUpdate({ target: settings.key, set: { value } });
  }
}

// --------------------------------------------------------------- Pemetaan

function toFolder(row: {
  id: string;
  name: string;
  color: string;
  parentId: string | null;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}): Folder {
  return { ...row };
}

function toIdeaMap(row: {
  id: string;
  title: string;
  summary: string;
  isFavorite: boolean;
  isArchived: boolean;
  isSample: boolean;
  folderId: string | null;
  color: string | null;
  lastOpenedAt: number;
  createdAt: number;
  updatedAt: number;
}): IdeaMap {
  return { ...row };
}

function toIdeaNode(row: {
  id: string;
  mapId: string;
  parentId: string | null;
  title: string;
  body: string;
  color: string | null;
  x: number;
  y: number;
  sortOrder: number;
  isCollapsed: boolean;
  bodyHidden: boolean;
  pinned: boolean;
  version: number;
  createdAt: number;
  updatedAt: number;
}): IdeaNode {
  return { ...row };
}

// -------------------------------------------------------------- Bantuan

/** Semua id keturunan sebuah cabang, dihitung dari daftar datar. */
export function descendants(nodes: IdeaNode[], id: string): Set<string> {
  const bucket = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.parentId) continue;
    const list = bucket.get(node.parentId) ?? [];
    list.push(node.id);
    bucket.set(node.parentId, list);
  }

  const out = new Set<string>();
  const stack = [...(bucket.get(id) ?? [])];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (out.has(current)) continue;
    out.add(current);
    stack.push(...(bucket.get(current) ?? []));
  }
  return out;
}

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    // &amp; harus terakhir, supaya "&amp;lt;" tidak ikut terdekode jadi "<".
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Mengambil ~90 karakter di sekitar kata yang cocok, dengan elipsis. */
function buildSnippet(text: string, needle: string, radius = 45): string {
  const index = text.toLowerCase().indexOf(needle.toLowerCase());
  if (index === -1) return text.slice(0, radius * 2) + (text.length > radius * 2 ? "…" : "");

  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + needle.length + radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

/** Satu instance untuk seluruh aplikasi. */
export const repo = new LocalRepository();
