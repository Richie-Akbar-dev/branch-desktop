/**
 * WorkspaceRepository — SATU-SATUNYA pintu masuk ke data.
 *
 * Aturan yang saya sarankan kamu pegang seumur proyek ini:
 *   Komponen UI tidak boleh mengimpor `db` atau tabel Drizzle secara langsung.
 *   Semuanya lewat repo ini.
 *
 * Kenapa? Karena di sinilah kamu nanti menempelkan sinkronisasi. Saat nanti kamu
 * menambahkan server, kamu cukup membuat `SyncedRepository` yang memanggil
 * `LocalRepository` lalu mengantre perubahan untuk dikirim. Kanvas, outline,
 * pencarian, ekspor — tidak satu pun perlu diubah. Itu jawaban atas pertanyaanmu
 * soal "apakah masih bisa menampung update ke depan".
 */
import { and, asc, desc, eq, inArray, isNull, like, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { maps, nodeTags, nodes, settings, tags } from "@/db/schema";
import type { IdeaMap, IdeaNode, MapFilter, SearchHit, Tag } from "./types";

export function newId(): string {
  return crypto.randomUUID();
}

const now = () => Date.now();

export class LocalRepository {
  // ---------------------------------------------------------------- Maps

  async listMaps(filter: MapFilter = {}): Promise<IdeaMap[]> {
    const conditions = [eq(maps.isArchived, filter.archived ?? false)];
    if (filter.favorite !== undefined) {
      conditions.push(eq(maps.isFavorite, filter.favorite));
    }

    let rows = await db
      .select()
      .from(maps)
      .where(and(...conditions))
      .orderBy(desc(maps.updatedAt));

    // Penyaringan per tag butuh satu langkah tambahan; jarang dipakai, jadi
    // tidak perlu dikorbankan ke satu query kompleks yang sulit dibaca.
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

  async getMap(id: string): Promise<IdeaMap | null> {
    const [row] = await db.select().from(maps).where(eq(maps.id, id)).limit(1);
    return row ? toIdeaMap(row) : null;
  }

  async createMap(input: { title: string; summary?: string; isSample?: boolean }): Promise<IdeaMap> {
    const timestamp = now();
    const row = {
      id: newId(),
      title: input.title.trim() || "Untitled map",
      summary: input.summary ?? "",
      isFavorite: false,
      isArchived: false,
      isSample: input.isSample ?? false,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await db.insert(maps).values(row);
    return toIdeaMap(row);
  }

  async updateMap(
    id: string,
    patch: Partial<Pick<IdeaMap, "title" | "summary" | "isFavorite" | "isArchived">>,
  ): Promise<number> {
    const updatedAt = now();
    await db
      .update(maps)
      .set({ ...patch, updatedAt })
      .where(eq(maps.id, id));
    return updatedAt;
  }

  /** Menghapus map sekaligus seluruh cabangnya (ON DELETE CASCADE). */
  async deleteMap(id: string): Promise<void> {
    await db.delete(maps).where(eq(maps.id, id));
  }

  /**
   * Menghapus semua map contoh sekaligus, tanpa menyentuh map buatan pengguna.
   * Mengembalikan jumlah yang terhapus supaya UI bisa memberi konfirmasi konkret.
   */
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
   * Penting: id node HARUS dibuat ulang, dan parent_id dipetakan ke id baru.
   * Kalau ini salah, hasil duplikatnya akan menunjuk ke cabang milik map asli.
   */
  async duplicateMap(id: string): Promise<IdeaMap | null> {
    const source = await this.getMap(id);
    if (!source) return null;

    const sourceNodes = await this.listNodes(id);
    const timestamp = now();
    const idMap = new Map<string, string>();
    for (const node of sourceNodes) idMap.set(node.id, newId());

    const copy: IdeaMap = {
      ...source,
      id: newId(),
      title: `${source.title} (copy)`,
      isSample: false,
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
          version: 1,
          createdAt: timestamp,
          updatedAt: timestamp,
        })),
      );

      // Ikut menyalin tag, kalau tidak duplikatnya kehilangan konteksnya.
      const links = await tx
        .select()
        .from(nodeTags)
        .where(inArray(nodeTags.nodeId, sourceNodes.map((n) => n.id)));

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

  // --------------------------------------------------------------- Nodes

  async listNodes(mapId: string): Promise<IdeaNode[]> {
    const rows = await db
      .select()
      .from(nodes)
      .where(eq(nodes.mapId, mapId))
      .orderBy(asc(nodes.sortOrder), asc(nodes.createdAt));
    return rows.map(toIdeaNode);
  }

  async getNode(id: string): Promise<IdeaNode | null> {
    const [row] = await db.select().from(nodes).where(eq(nodes.id, id)).limit(1);
    return row ? toIdeaNode(row) : null;
  }

  /** Ide pusat sebuah map — node dengan parent_id null. */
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
    const sortOrder = await this.nextSortOrder(input.mapId, input.parentId);

    const row = {
      id: newId(),
      mapId: input.mapId,
      parentId: input.parentId,
      title: input.title ?? "",
      body: input.body ?? "",
      color: input.color ?? null,
      x: input.x ?? 0,
      y: input.y ?? 0,
      sortOrder,
      isCollapsed: false,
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
        "title" | "body" | "color" | "x" | "y" | "sortOrder" | "isCollapsed" | "parentId"
      >
    >,
  ): Promise<number> {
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
    return updatedAt;
  }

  async deleteNode(id: string): Promise<void> {
    const node = await this.getNode(id);
    await db.delete(nodes).where(eq(nodes.id, id));
    if (node) await this.touchMap(node.mapId, now());
  }

  /**
   * Memindahkan cabang ke induk lain.
   * Menolak perpindahan yang akan membuat lingkaran (memindahkan sebuah cabang
   * ke dalam anak-cucunya sendiri) — kalau lolos, canvas akan menggantung dan
   * tak ada lagi cara memperbaikinya lewat UI.
   */
  async moveNode(id: string, newParentId: string | null): Promise<void> {
    if (id === newParentId) throw new Error("Tidak bisa memindahkan cabang ke dirinya sendiri.");

    if (newParentId) {
      const node = await this.getNode(id);
      if (!node) throw new Error("Cabang tidak ditemukan.");
      if (node.mapId !== (await this.getNode(newParentId))?.mapId) {
        throw new Error("Tidak bisa memindahkan cabang ke map yang berbeda.");
      }
      const descendants = await this.descendantIds(id);
      if (descendants.has(newParentId)) {
        throw new Error("Tidak bisa memindahkan cabang ke dalam cabang turunannya sendiri.");
      }
    }

    await this.updateNode(id, {
      parentId: newParentId,
      sortOrder: await this.nextSortOrder(
        (await this.getNode(id))!.mapId,
        newParentId,
      ),
    });
  }

  /** Semua id keturunan (anak, cucu, dst) — dipakai penjaga lingkaran di atas. */
  async descendantIds(id: string): Promise<Set<string>> {
    const mapId = (await this.getNode(id))?.mapId;
    if (!mapId) return new Set();

    const all = await db
      .select({ id: nodes.id, parentId: nodes.parentId })
      .from(nodes)
      .where(eq(nodes.mapId, mapId));

    const childrenOf = new Map<string, string[]>();
    for (const row of all) {
      if (!row.parentId) continue;
      const bucket = childrenOf.get(row.parentId) ?? [];
      bucket.push(row.id);
      childrenOf.set(row.parentId, bucket);
    }

    const result = new Set<string>();
    const stack = [...(childrenOf.get(id) ?? [])];
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (result.has(current)) continue;
      result.add(current);
      stack.push(...(childrenOf.get(current) ?? []));
    }
    return result;
  }

  private async nextSortOrder(mapId: string, parentId: string | null): Promise<number> {
    const [row] = await db
      .select({ max: sql<number | null>`max(${nodes.sortOrder})` })
      .from(nodes)
      .where(
        and(
          eq(nodes.mapId, mapId),
          parentId === null ? isNull(nodes.parentId) : eq(nodes.parentId, parentId),
        ),
      );
    return (row?.max ?? 0) + 1;
  }

  private async touchMap(mapId: string, timestamp: number): Promise<void> {
    await db.update(maps).set({ updatedAt: timestamp }).where(eq(maps.id, mapId));
  }

  // ------------------------------------------------------------ Pencarian

  /**
   * Pencarian global: judul cabang, penjelasan, dan nama tag.
   * Dilakukan di sisi aplikasi setelah mengambil kandidat, supaya cuplikan
   * teks di sekitar kata yang cocok bisa ditampilkan — jauh lebih berguna
   * daripada sekadar daftar judul.
   */
  async search(query: string, limit = 60): Promise<SearchHit[]> {
    const needle = query.trim();
    if (needle.length === 0) return [];
    const pattern = `%${needle.replace(/[%_]/g, (char) => `\\${char}`)}%`;

    const rows = await db
      .select({
        mapId: nodes.mapId,
        mapTitle: maps.title,
        nodeId: nodes.id,
        nodeTitle: nodes.title,
        body: nodes.body,
        archived: maps.isArchived,
      })
      .from(nodes)
      .innerJoin(maps, eq(maps.id, nodes.mapId))
      .where(or(like(nodes.title, pattern), like(nodes.body, pattern)))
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

    // Tag dicari terpisah, lalu digabung. Map yang diarsipkan tetap muncul,
    // tapi ditandai supaya UI bisa memberi label "di Archive".
    const tagMatches = await this.searchByTag(needle, limit - hits.length);
    return [...hits, ...tagMatches].slice(0, limit);
  }

  private async searchByTag(needle: string, remaining: number): Promise<SearchHit[]> {
    if (remaining <= 0) return [];

    const matchedTags = await db
      .select()
      .from(tags)
      .where(like(tags.name, `%${needle}%`))
      .limit(20);
    if (matchedTags.length === 0) return [];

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
      .where(inArray(tags.id, matchedTags.map((tag) => tag.id)))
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

  // ----------------------------------------------------------------- Tags

  async listTags(): Promise<Tag[]> {
    const rows = await db.select().from(tags).orderBy(asc(tags.name));
    return rows.map((row) => ({ id: row.id, name: row.name, color: row.color }));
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

  // ------------------------------------------------------------- Settings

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

// ------------------------------------------------------------- Pemetaan

/**
 * Baris database -> tipe domain.
 *
 * Terlihat berlebihan karena bentuknya hampir sama, tapi ini yang menjaga UI tetap
 * buta terhadap Drizzle. Kalau nanti kolom database berubah (misalnya `body`
 * dipecah menjadi `body` + `body_format`), hanya fungsi ini yang perlu disesuaikan.
 */
function toIdeaMap(row: {
  id: string;
  title: string;
  summary: string;
  isFavorite: boolean;
  isArchived: boolean;
  isSample: boolean;
  createdAt: number;
  updatedAt: number;
}): IdeaMap {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    isFavorite: row.isFavorite,
    isArchived: row.isArchived,
    isSample: row.isSample,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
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
  version: number;
  createdAt: number;
  updatedAt: number;
}): IdeaNode {
  return { ...row };
}

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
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
