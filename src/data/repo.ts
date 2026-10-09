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
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { folders, maps, nodeTags, nodes, settings, tags } from "@/db/schema";
import { descendantIds } from "./layout";
import type { Folder, IdeaMap, IdeaNode } from "./types";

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

/**
 * Menyusun daftar cabang supaya induk selalu datang SEBELUM anaknya.
 * Wajib untuk insert ulang (undo Ctrl+Z): SQLite memeriksa foreign key per
 * baris, jadi anak yang masuk lebih dulu dari induknya akan ditolak.
 */
function parentsFirst(list: IdeaNode[]): IdeaNode[] {
  const idSet = new Set(list.map((node) => node.id));
  const ordered: IdeaNode[] = [];
  const placed = new Set<string>();
  let remaining = [...list];

  while (remaining.length > 0) {
    const ready = remaining.filter(
      (node) => !node.parentId || !idSet.has(node.parentId) || placed.has(node.parentId),
    );
    // Kalau tidak ada yang siap (seharusnya mustahil — pohon sehat), masukkan
    // sisanya apa adanya supaya loop tidak abadi.
    const batch = ready.length > 0 ? ready : remaining;
    for (const node of batch) {
      ordered.push(node);
      placed.add(node.id);
    }
    remaining = remaining.filter((node) => !placed.has(node.id));
  }
  return ordered;
}

export class LocalRepository {
  // --------------------------------------------------------------- Folder

  async listFolders(): Promise<Folder[]> {
    const rows = await db.select().from(folders).orderBy(asc(folders.sortOrder), asc(folders.name));
    return rows.map((folder) => ({ ...folder }));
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
    return { ...row };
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
    await db
      .update(maps)
      .set({ folderId: folder.parentId ?? null })
      .where(eq(maps.folderId, id));
    await db.delete(folders).where(eq(folders.id, id));
  }

  /** Mengembalikan folder yang baru dihapus (undo Ctrl+Z). */
  async restoreFolder(folder: Folder): Promise<void> {
    await db.insert(folders).values(folder);
  }

  // ----------------------------------------------------------------- Maps

  /** Seluruh map — dimuat sekali di awal supaya dasbor tidak perlu bolak-balik. */
  async listAllMaps(): Promise<IdeaMap[]> {
    const rows = await db.select().from(maps).orderBy(desc(maps.updatedAt));
    return rows.map((map) => ({ ...map }));
  }

  async getMap(id: string): Promise<IdeaMap | null> {
    const [row] = await db.select().from(maps).where(eq(maps.id, id)).limit(1);
    return row ? { ...row } : null;
  }

  async createMap(input: {
    title: string;
    summary?: string;
    folderId?: string | null;
    color?: string;
  }): Promise<IdeaMap> {
    const timestamp = now();
    const total = await db.select({ id: maps.id }).from(maps);
    const row = {
      id: newId(),
      title: input.title.trim() || "Untitled map",
      summary: input.summary ?? "",
      isPinned: false,
      folderId: input.folderId ?? null,
      color: input.color ?? colorFor(total.length),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.insert(maps).values(row);
    return { ...row };
  }

  async updateMap(
    id: string,
    patch: Partial<Pick<IdeaMap, "title" | "summary" | "isPinned" | "folderId" | "color">>,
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

  /** Mengembalikan map beserta seluruh cabangnya yang baru dihapus (undo Ctrl+Z). */
  async restoreMap(map: IdeaMap, nodeList: IdeaNode[]): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.insert(maps).values(map);
      if (nodeList.length > 0) {
        await tx.insert(nodes).values(parentsFirst(nodeList));
      }
    });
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
      isPinned: false,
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
    return rows.map((node) => ({ ...node }));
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
    return rows.map((node) => ({ ...node }));
  }

  async getNode(id: string): Promise<IdeaNode | null> {
    const [row] = await db.select().from(nodes).where(eq(nodes.id, id)).limit(1);
    return row ? { ...row } : null;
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
    return { ...row };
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

  /**
   * Menyimpan posisi kartu di kanvas.
   *
   * `pinned = true` untuk kartu yang DITARIK pengguna: posisinya dikunci supaya
   * tata letak otomatis tidak memindahkannya lagi.
   */
  async savePositions(
    positions: Array<{ id: string; x: number; y: number }>,
    pinned = true,
  ): Promise<void> {
    for (const item of positions) {
      await db.update(nodes).set({ x: item.x, y: item.y, pinned }).where(eq(nodes.id, item.id));
    }
  }

  async deleteNode(id: string): Promise<void> {
    const node = await this.getNode(id);
    await db.delete(nodes).where(eq(nodes.id, id));
    if (node) await this.touchMap(node.mapId, now());
  }

  /** Mengembalikan cabang-cabang yang baru dihapus (undo Ctrl+Z). */
  async restoreNodes(nodeList: IdeaNode[]): Promise<void> {
    if (nodeList.length === 0) return;
    await db.insert(nodes).values(parentsFirst(nodeList));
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
      if (descendantIds(siblings, id).has(newParentId)) {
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

  // ------------------------------------------------------------------ Tags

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

/** Satu instance untuk seluruh aplikasi. */
export const repo = new LocalRepository();
