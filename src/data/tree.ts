import type { IdeaNode, NodeTree } from "./types";

/**
 * Menyusun daftar node datar menjadi pohon.
 *
 * Perhatikan blok `else`: node yang induknya tidak ada (misalnya induknya terhapus
 * di perangkat lain, atau data datang tidak lengkap saat sinkronisasi nanti) tetap
 * ditampilkan di akar, bukan hilang begitu saja. Cabang yatim yang tidak terlihat
 * adalah cara kehilangan data yang paling menyebalkan.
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

/** Semua keturunan sebuah node, dipakai untuk menyembunyikan sub-pohon yang terlipat. */
export function collectDescendants(node: NodeTree, into = new Set<string>()): Set<string> {
  for (const child of node.children) {
    into.add(child.id);
    collectDescendants(child, into);
  }
  return into;
}

/** Jumlah total cabang pada sebuah pohon — untuk label di kartu library. */
export function countNodes(list: NodeTree[]): number {
  return list.reduce((total, node) => total + 1 + countNodes(node.children), 0);
}
