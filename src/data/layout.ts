/**
 * Tata letak kanvas.
 *
 * Fungsi-fungsi di sini TIDAK bergantung pada React sama sekali — semuanya
 * murni perhitungan. Itu disengaja: logika ini sudah diuji di prototipe HTML,
 * jadi memindahkannya apa adanya jauh lebih aman daripada menulis ulang.
 */
import type { IdeaNode, NodeTree } from "./types";

/**
 * Jarak susun dalam piksel. Perbandingan vertikal : horizontal = 2 : 1.
 *   horizontal (antar kolom kedalaman) = 40 px  → langkah kolom = 212 + 40
 *   vertikal   (antar baris)           = 80 px  → langkah baris = 110 + 80
 */
export const GAP_X = 40;
export const GAP_Y = 80;
export const LAYOUT_COL = 252; // CARD_W (212) + GAP_X
export const LAYOUT_ROW = 190; // CARD_H (110) + GAP_Y
export const CARD_W = 212;
export const CARD_H = 110;

/** Anak-anak sebuah cabang, sudah urut. */
export function childrenOf(nodes: IdeaNode[], id: string | null): IdeaNode[] {
  return nodes
    .filter((node) => node.parentId === id)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Cabang tingkat atas.
 *
 * Perhatikan syarat kedua: cabang yang induknya TIDAK ADA di daftar tetap
 * ditampilkan di akar. Tanpa itu, cabang yatim — misalnya karena induknya
 * terhapus — akan hilang dari layar padahal masih ada di database, dan itu
 * cara kehilangan data yang paling menyebalkan.
 */
export function rootsOf(nodes: IdeaNode[]): IdeaNode[] {
  const ids = new Set(nodes.map((node) => node.id));
  return nodes
    .filter((node) => !node.parentId || !ids.has(node.parentId))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/** Id cabang yang sedang tampil — anak dari cabang yang disembunyikan tidak ikut. */
export function visibleIds(nodes: IdeaNode[]): Set<string> {
  const out = new Set<string>();
  const visit = (node: IdeaNode) => {
    out.add(node.id);
    if (!node.isCollapsed) childrenOf(nodes, node.id).forEach(visit);
  };
  rootsOf(nodes).forEach(visit);
  return out;
}

export function visibleNodes(nodes: IdeaNode[]): IdeaNode[] {
  const ids = visibleIds(nodes);
  return nodes.filter((node) => ids.has(node.id));
}

/**
 * Menghitung tata letak pohon dan MENYIMPAN posisinya ke setiap cabang.
 *
 * Kenapa disimpan, bukan dihitung ulang tiap kali digambar? Karena kartu bisa
 * ditarik pengguna. Kalau posisi selalu dihitung ulang dari pohonnya, hasil
 * tarikan itu akan hilang setiap kali kanvas digambar ulang.
 *
 * Cabang yang sudah ditarik ditandai `pinned` dan DILEWATI — kecuali `force`,
 * yaitu yang dilakukan tombol "Susun ulang" untuk mengembalikan semuanya.
 *
 * `isCollapsed` sengaja diabaikan di perhitungan ini. Kalau tidak, menyembunyikan
 * satu cabang akan menggeser semua cabang lain dan kanvas terasa melompat-lompat.
 */
export function applyLayout(
  nodes: IdeaNode[],
  force: boolean,
): Array<{ id: string; x: number; y: number; pinned: boolean }> {
  let row = 0;
  const spot: Record<string, { x: number; y: number }> = {};

  const walk = (node: IdeaNode, depth: number) => {
    const kids = childrenOf(nodes, node.id);
    if (kids.length === 0) {
      spot[node.id] = { x: depth * LAYOUT_COL, y: row * LAYOUT_ROW };
      row += 1;
      return;
    }
    const first = row;
    kids.forEach((kid) => walk(kid, depth + 1));
    spot[node.id] = { x: depth * LAYOUT_COL, y: ((first + row - 1) / 2) * LAYOUT_ROW };
  };

  rootsOf(nodes).forEach((root) => {
    walk(root, 0);
    row += 0.5;
  });

  return nodes
    .filter((node) => force || !node.pinned)
    .map((node) => {
      const place = spot[node.id] ?? { x: 0, y: 0 };
      return { id: node.id, x: place.x, y: place.y, pinned: false };
    });
}

/** Kotak pembatas semua cabang — dipakai fit-to-view dan minimap. */
export function boundsOf(items: Array<{ x: number; y: number }>) {
  if (items.length === 0) return { x: 0, y: 0, w: CARD_W, h: CARD_H };
  const xs = items.map((item) => item.x);
  const ys = items.map((item) => item.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x,
    y,
    w: Math.max(...xs) - x + CARD_W,
    h: Math.max(...ys) - y + CARD_H,
  };
}

/**
 * Menyusun daftar datar menjadi pohon untuk tampilan Kerangka.
 * Cabang yatim tetap muncul di akar, alasannya sama seperti `rootsOf`.
 */
export function buildTree(nodes: IdeaNode[]): NodeTree[] {
  const byId = new Map<string, NodeTree>();
  for (const node of nodes) byId.set(node.id, { ...node, children: [] });

  const roots: NodeTree[] = [];
  for (const node of nodes) {
    const current = byId.get(node.id)!;
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    if (parent) parent.children.push(current);
    else roots.push(current);
  }

  const sortRecursive = (list: NodeTree[]) => {
    list.sort((a, b) => a.sortOrder - b.sortOrder);
    for (const item of list) sortRecursive(item.children);
  };
  sortRecursive(roots);

  return roots;
}

/** Semua keturunan sebuah cabang — dipakai penjaga lingkaran saat memindahkan. */
export function descendantIds(nodes: IdeaNode[], id: string): Set<string> {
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
