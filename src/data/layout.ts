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
export const CARD_W = 212;
export const CARD_H = 110;

/**
 * SATU tempat untuk semua jarak tata letak (dipakai computeLayout, tidyLayout,
 * placeNewChild, dan applyLayout).
 *  · depth: jarak induk ke anak di sepanjang sumbu arah (tepi ke tepi).
 *  · cross: jarak antartepi antar kartu sekelompok di sumbu tegaknya.
 * Horizontal (kanan/kiri): kelompok bertumpuk vertikal, jadi cross rapat (24).
 * Vertikal (bawah/atas): kelompok berjajar horizontal, cross lebih lapang (32).
 */
export const GAPS = {
  horizontal: { depth: 72, cross: 24 },
  vertical: { depth: 64, cross: 32 },
} as const;

/** Kisi untuk applyLayout (perletakan awal map yang belum pernah ditata). */
const LAYOUT_COL = CARD_W + GAPS.horizontal.depth;
const LAYOUT_ROW = CARD_H + GAPS.horizontal.cross;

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

/* ════════════════════════════════════════════════════════════════════════════
 * Tata letak kanvas: merapikan (tidyLayout), susun dari awal (computeLayout),
 * dan posisi cabang baru (placeNewChild).
 *
 * Semua fungsi di bagian ini murni: tidak menyentuh database, React, atau DOM.
 * Ukuran kartu bisa diberikan dari luar (kartu yang sudah terukur di layar);
 * kalau tidak, dipakai `estimateCardSize`.
 * ════════════════════════════════════════════════════════════════════════════ */

export type Dir = "right" | "left" | "down" | "up";
export type Size = { w: number; h: number };
export type Box = { x: number; y: number; w: number; h: number };
export type Placed = { id: string; x: number; y: number };
/** Arah susun dari awal. `twoH`/`twoV` = dua sisi, anak-anak pertama dibagi bergantian. */
export type Arrangement = Dir | "twoH" | "twoV";

const DIRS: Dir[] = ["right", "left", "down", "up"];

/**
 * Selisih relatif di bawah 15% dianggap "hampir sama" (histeresis): arahnya
 * lalu diambil dari arah induk itu sendiri, bukan dari sumbu yang kebetulan lebih besar.
 */
export const TIE_RATIO = 0.15;

/**
 * Perkiraan ukuran kartu. Lebar tetap; tinggi bertambah bila penjelasan tampil.
 * Harus sejalan dengan CSS `.node` dan `.node .b`, tetapi hanya perkiraan —
 * kalau kartu sudah terukur di layar, ukuran terukurlah yang dipakai.
 */
export function estimateCardSize(node: IdeaNode): Size {
  const text = node.body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (node.bodyHidden || node.isCollapsed || text.length === 0) return { w: CARD_W, h: CARD_H };
  const lines = Math.min(6, Math.ceil(text.length / 34));
  return { w: CARD_W, h: CARD_H + lines * 17 };
}

/**
 * SATU-SATUNYA pengenal sektor. Dipakai `directionsOf` (dan lewat itu Rapikan
 * dan garis kanvas), supaya tidak ada dua aturan yang bisa berbeda.
 *
 * Vektor pusat induk ke pusat anak dinormalisasi oleh ukuran rata-rata kedua
 * kartu, lalu sumbu yang lebih besar menang; tandanya menentukan sisi:
 *   nx = |dx| / ((lebar induk + lebar anak) / 2)
 *   ny = |dy| / ((tinggi induk + tinggi anak) / 2)
 * Contoh: dx = 330, dy = -120, kartu 212×94 → nx 1,56 > ny 1,28 → kanan.
 *
 * Histeresis: bila nx dan ny hampir sama (selisih ≤ TIE_RATIO terhadap yang
 * besar), arahnya diambil dari `fallback` = arah induk itu sendiri.
 *
 * Penstabil keselarasan: anak satu kelompok (satu sisi) berbagi tepi yang sama
 * — kanan/kiri berbagi tepi kiri/kanan, bawah/atas berbagi tepi atas/bawah.
 * Kelompok yang melebar (lima anak atau lebih) bisa membuat vektor pusat anak
 * terlihat "bawah" padahal jelas kanan. Karena itu, bila kartu hanya selaras di
 * satu sumbu terhadap saudaranya di sisi yang sama, sumbu itulah yang menang.
 * `siblings` = kotak saudara (tidak termasuk anak itu sendiri).
 */
export function sectorOf(parent: Box, child: Box, fallback: Dir, siblings: Box[] = []): Dir {
  const pcx = parent.x + parent.w / 2;
  const pcy = parent.y + parent.h / 2;
  const ccx = child.x + child.w / 2;
  const ccy = child.y + child.h / 2;
  const dx = ccx - pcx;
  const dy = ccy - pcy;
  const nx = Math.abs(dx) / ((parent.w + child.w) / 2);
  const ny = Math.abs(dy) / ((parent.h + child.h) / 2);

  // Penstabil keselarasan. "Lepas" = kartu sepenuhnya di luar induk pada sumbu itu.
  const near = (a: number, b: number) => Math.abs(a - b) <= 2;
  const beyondRight = child.x >= parent.x + parent.w - 0.5;
  const beyondLeft = child.x + child.w <= parent.x + 0.5;
  const beyondBelow = child.y >= parent.y + parent.h - 0.5;
  const beyondAbove = child.y + child.h <= parent.y + 0.5;
  // Berapa saudara di sisi yang sama berbagi tepi dengan anak ini, per sumbu.
  // Baris atas dua kelompok bisa kebetulan sejajar; yang paling banyak sekutunya menang.
  let sharedX = 0;
  let sharedY = 0;
  for (const o of siblings) {
    const oRight = o.x >= parent.x + parent.w - 0.5;
    const oLeft = o.x + o.w <= parent.x + 0.5;
    const oBelow = o.y >= parent.y + parent.h - 0.5;
    const oAbove = o.y + o.h <= parent.y + 0.5;
    if (((beyondRight && oRight) || (beyondLeft && oLeft)) && (near(o.x, child.x) || near(o.x + o.w, child.x + child.w))) {
      sharedX += 1;
    }
    if (((beyondBelow && oBelow) || (beyondAbove && oAbove)) && (near(o.y, child.y) || near(o.y + o.h, child.y + child.h))) {
      sharedY += 1;
    }
  }
  if (sharedX !== sharedY) {
    if (sharedX > sharedY) return dx >= 0 ? "right" : "left";
    return dy >= 0 ? "down" : "up";
  }

  if (nx === 0 && ny === 0) return fallback;
  if (Math.abs(nx - ny) <= TIE_RATIO * Math.max(nx, ny)) return fallback;
  if (nx > ny) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "down" : "up";
}

/** Anak per induk, sudah urut sortOrder. Cabang yatim tidak masuk di sini (lihat rootsOf). */
function bucketOf(nodes: IdeaNode[]): Map<string, IdeaNode[]> {
  const ids = new Set(nodes.map((node) => node.id));
  const out = new Map<string, IdeaNode[]>();
  for (const node of [...nodes].sort((a, b) => a.sortOrder - b.sortOrder)) {
    if (!node.parentId || node.parentId === node.id || !ids.has(node.parentId)) continue;
    const list = out.get(node.parentId) ?? [];
    list.push(node);
    out.set(node.parentId, list);
  }
  return out;
}

/**
 * Arah setiap anak satu induk. Setiap anak dinilai dengan `sectorOf` terhadap
 * saudara-saudaranya (penstabil keselarasan), dan induknya sebagai fallback.
 */
function classifyChildren(
  parent: Box,
  kids: Array<{ id: string; box: Box }>,
  fallback: Dir,
): Map<string, Dir> {
  const out = new Map<string, Dir>();
  for (const kid of kids) {
    const siblings = kids.filter((other) => other.id !== kid.id).map((other) => other.box);
    out.set(kid.id, sectorOf(parent, kid.box, fallback, siblings));
  }
  return out;
}

/**
 * Arah setiap cabang dari posisinya sekarang. Akar dianggap menghadap kanan.
 * Cabang yang tidak terjangkau dari akar (siklus) tidak mendapat arah.
 */
export function directionsOf(nodes: IdeaNode[], boxOf: (node: IdeaNode) => Box): Map<string, Dir> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const kids = bucketOf(nodes);
  const out = new Map<string, Dir>();
  const queue: string[] = [];
  for (const root of rootsOf(nodes)) {
    out.set(root.id, "right");
    queue.push(root.id);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const parent = byId.get(queue[head])!;
    const parentDir = out.get(parent.id)!;
    const fresh = (kids.get(parent.id) ?? []).filter((kid) => !out.has(kid.id));
    const dirs = classifyChildren(
      boxOf(parent),
      fresh.map((kid) => ({ id: kid.id, box: boxOf(kid) })),
      parentDir,
    );
    for (const kid of fresh) {
      out.set(kid.id, dirs.get(kid.id)!);
      queue.push(kid.id);
    }
  }
  return out;
}

/** Cabang yang dipilih beserta keturunannya. Kosong bila id tidak ada. */
export function scopeOf(nodes: IdeaNode[], anchorId: string | null): IdeaNode[] {
  if (!anchorId) return nodes;
  if (!nodes.some((node) => node.id === anchorId)) return [];
  const inside = descendantIds(nodes, anchorId);
  inside.add(anchorId);
  return nodes.filter((node) => inside.has(node.id));
}

type Piece = { id: string; x: number; y: number; w: number; h: number };
type Shape = { pieces: Piece[]; size: Size };

type TreeConfig = {
  sizeOf: (node: IdeaNode) => Size;
  dirOf: (node: IdeaNode) => Dir;
  /** Urutan anak dalam satu kelompok. */
  orderKids: (kids: IdeaNode[], dir: Dir) => IdeaNode[];
  compact: boolean;
};

const overlap = (a: Piece, b: Piece) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 &&
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;

/**
 * Seberapa jauh `moving` harus didorong ke arah `dir` agar tidak menumpuk
 * `fixed` (0 = sudah aman). Dorongan selalu menjauh, jadi pasti berhenti.
 */
function clearance(moving: Piece[], fixed: Piece[], dir: Dir, gap: number): number {
  let need = 0;
  for (const m of moving) {
    for (const f of fixed) {
      if (!overlap(m, f)) continue;
      if (dir === "right") need = Math.max(need, f.x + f.w - m.x + gap);
      else if (dir === "left") need = Math.max(need, m.x + m.w - f.x + gap);
      else if (dir === "down") need = Math.max(need, f.y + f.h - m.y + gap);
      else need = Math.max(need, m.y + m.h - f.y + gap);
    }
  }
  return need;
}

/**
 * Sektor pertama anak yang terbaca berbeda dari penempatannya (null = semua cocok).
 * Dibaca dari kotak kartu di dalam induk dengan fallback yang sama seperti
 * `directionsOf` (arah induk), jadi hasilnya sama persis dengan pembacaan kanvas.
 */
function misfiled(
  kids: IdeaNode[],
  pieces: Piece[],
  size: Size,
  dirOf: (node: IdeaNode) => Dir,
  fallback: Dir,
): Dir | null {
  const parentBox: Box = { x: 0, y: 0, w: size.w, h: size.h };
  const boxFor = (id: string): Box | null => {
    const piece = pieces.find((item) => item.id === id);
    return piece ? { x: piece.x, y: piece.y, w: piece.w, h: piece.h } : null;
  };
  const all = kids.map((kid) => ({ id: kid.id, box: boxFor(kid.id) })).filter((item): item is { id: string; box: Box } => item.box !== null);
  for (const item of all) {
    const want = dirOf(kids.find((kid) => kid.id === item.id)!);
    const siblings = all.filter((other) => other.id !== item.id).map((other) => other.box);
    if (sectorOf(parentBox, item.box, fallback, siblings) !== want) return want;
  }
  return null;
}

/**
 * Inti penataan. Setiap subpohon dihitung bawah-atas sebagai bentuk relatif
 * terhadap kartunya sendiri. Anak-anak satu kelompok dipasang sebagai pita
 * (pitanya = kotak pembatas subpohon anak), dipusatkan terhadap induk, dan
 * antarpita berjarak `gapCross`. Kelompok yang menumpuk kelompok lain yang
 * sudah dipasang didorong menjauh di sumbu kedalamannya.
 *
 * Karena setiap bentuk sudah bebas tabrakan di dalamnya, seluruh pohon juga
 * bebas tabrakan — tidak perlu penyelesai terpisah yang bisa saling tarik.
 */
function layoutTree(scope: IdeaNode[], roots: IdeaNode[], cfg: TreeConfig): Map<string, Placed> {
  const kidsOf = bucketOf(scope);
  const onPath = new Set<string>();
  const done = new Set<string>();
  /** Koordinat relatif dibulatkan ke kelipatan 2 px, jadi hasilnya sama persis saat dibaca ulang. */
  const even = (value: number) => Math.round(value / 2) * 2;

  const groupAt = (
    dir: Dir,
    parent: Size,
    kids: Array<{ id: string; size: Size; pieces: Piece[] }>,
    extra: number,
    shift: number,
    depthGap: number,
    crossGap: number,
  ): Piece[] => {
    const horiz = dir === "right" || dir === "left";
    const boxOf = (pieces: Piece[]) => ({
      x0: Math.min(...pieces.map((p) => p.x)),
      y0: Math.min(...pieces.map((p) => p.y)),
      x1: Math.max(...pieces.map((p) => p.x + p.w)),
      y1: Math.max(...pieces.map((p) => p.y + p.h)),
    });
    const boxes = kids.map((kid) => boxOf(kid.pieces));
    const crossLen = (i: number) => (horiz ? boxes[i].y1 - boxes[i].y0 : boxes[i].x1 - boxes[i].x0);
    let total = crossGap * Math.max(0, kids.length - 1);
    for (let i = 0; i < kids.length; i += 1) total += crossLen(i);
    let cursor = (horiz ? parent.h : parent.w) / 2 - total / 2 + shift;

    const out: Piece[] = [];
    // Anak tunggal: KARTUNYA dipusatkan terhadap induk (bukan kotak subpohonnya).
    const single = kids.length === 1;
    kids.forEach((kid, i) => {
      let ox: number;
      let oy: number;
      if (single && horiz) {
        ox = dir === "right" ? parent.w + depthGap + extra : -depthGap - extra - kid.size.w;
        oy = (parent.h - kid.size.h) / 2;
      } else if (single) {
        oy = dir === "down" ? parent.h + depthGap + extra : -depthGap - extra - kid.size.h;
        ox = (parent.w - kid.size.w) / 2;
      } else if (horiz) {
        ox = dir === "right" ? parent.w + depthGap + extra : -depthGap - extra - kid.size.w;
        oy = cursor - boxes[i].y0;
      } else {
        oy = dir === "down" ? parent.h + depthGap + extra : -depthGap - extra - kid.size.h;
        ox = cursor - boxes[i].x0;
      }
      ox = even(ox);
      oy = even(oy);
      for (const piece of kid.pieces) out.push({ ...piece, x: piece.x + ox, y: piece.y + oy });
      cursor += crossLen(i) + crossGap;
    });
    return out;
  };

  const build = (node: IdeaNode): Shape => {
    onPath.add(node.id);
    done.add(node.id);
    const size = cfg.sizeOf(node);

    // Mode "compact": cabang yang diciutkan dianggap daun. Bawaannya "reserve": tetap dihitung.
    const kids = cfg.compact && node.isCollapsed
      ? []
      : (kidsOf.get(node.id) ?? []).filter((kid) => !onPath.has(kid.id) && !done.has(kid.id));
    const shapes = new Map<string, Shape>();
    for (const kid of kids) shapes.set(kid.id, build(kid));

    // Kelompok per sisi, dengan urutan sendiri.
    const groups = new Map<Dir, Array<{ id: string; size: Size; pieces: Piece[] }>>();
    for (const dir of DIRS) {
      const group = cfg.orderKids(kids.filter((kid) => cfg.dirOf(kid) === dir), dir);
      if (group.length === 0) continue;
      groups.set(dir, group.map((kid) => ({ id: kid.id, size: shapes.get(kid.id)!.size, pieces: shapes.get(kid.id)!.pieces })));
    }

    // Penataan diulang bila ada anak yang kebetulan sejajar dengan kelompok lain
    // sehingga sektornya terbaca berbeda dari penempatannya: kelompok yang
    // bermasalah digeser 2 px di sumbu silangnya.
    // Arah induk sendiri = fallback pembacaan `directionsOf` (akar selalu kanan).
    const selfDir: Dir = roots.some((root) => root.id === node.id) ? "right" : cfg.dirOf(node);
    const shifts = new Map<Dir, number>();
    let pieces: Piece[] = [];
    // 400 percobaan: cukup untuk 800 peta uji acak (seed 168 butuh lebih dari 60).
    for (let attempt = 0; attempt < 400; attempt += 1) {
      pieces = [{ id: node.id, x: 0, y: 0, w: size.w, h: size.h }];
      for (const dir of DIRS) {
        const items = groups.get(dir);
        if (!items) continue;
        const horiz = dir === "right" || dir === "left";
        const depthGap = horiz ? GAPS.horizontal.depth : GAPS.vertical.depth;
        const crossGap = horiz ? GAPS.horizontal.cross : GAPS.vertical.cross;
        const shift = shifts.get(dir) ?? 0;
        // Dorong kelompok ke luar sampai tidak menumpuk apa pun yang sudah dipasang.
        let extra = 0;
        let moving = groupAt(dir, size, items, extra, shift, depthGap, crossGap);
        for (let guard = 0; guard < 500; guard += 1) {
          const need = clearance(moving, pieces, dir, depthGap);
          if (need <= 0) break;
          extra += need;
          moving = groupAt(dir, size, items, extra, shift, depthGap, crossGap);
        }
        pieces.push(...moving);
      }
      const bad = misfiled(kids, pieces, size, cfg.dirOf, selfDir);
      if (!bad) break;
      shifts.set(bad, (shifts.get(bad) ?? 0) + 2);
    }

    onPath.delete(node.id);
    return { pieces, size };
  };

  // Akar pertama (anchor) tidak bergerak. Akar lain didorong ke bawah bila menumpuk.
  const placed: Piece[] = [];
  for (const root of roots) {
    const shape = build(root);
    const moving = shape.pieces.map((p) => ({ ...p, x: p.x + root.x, y: p.y + root.y }));
    let dy = 0;
    for (let guard = 0; guard < 500; guard += 1) {
      const shifted = moving.map((p) => ({ ...p, y: p.y + dy }));
      const need = clearance(shifted, placed, "down", GAPS.vertical.depth);
      if (need <= 0) break;
      dy += need;
    }
    dy = even(dy);
    for (const p of moving) placed.push({ ...p, y: p.y + dy });
  }

  // Anchor (akar pertama) tidak disentuh. Akar lain dibulatkan supaya stabil saat dibaca ulang.
  const anchorId = roots[0]?.id;
  const out = new Map<string, Placed>();
  for (const piece of placed) {
    const keep = piece.id === anchorId;
    out.set(piece.id, {
      id: piece.id,
      x: keep ? piece.x : even(piece.x),
      y: keep ? piece.y : even(piece.y),
    });
  }
  return out;
}

/** Opsi tidyLayout dan computeLayout. Jarak diambil dari GAPS. */
export type LayoutOptions = {
  sizeOf?: (node: IdeaNode) => Size;
  /** Cabang yang tidak bergerak dan menjadi pusat penataan. Null = seluruh map. */
  anchorId?: string | null;
  /** "reserve" (bawaan): anak cabang yang diciutkan tetap dihitung. "compact": dianggap daun. */
  collapsedMode?: "reserve" | "compact";
};

function configFrom(options: LayoutOptions) {
  return {
    sizeOf: options.sizeOf ?? estimateCardSize,
    compact: options.collapsedMode === "compact",
  };
}

/**
 * MERAPIKAN: menata ulang kartu dengan menghormati posisi kasarnya sekarang.
 * Sisi dan urutan setiap anak ditentukan dari posisinya, lalu dipasang rapi.
 * Idempoten: menjalankannya pada hasilnya sendiri tidak menggeser kartu apa pun.
 * Tidak mengubah sortOrder.
 */
export function tidyLayout(nodes: IdeaNode[], options: LayoutOptions = {}): Placed[] {
  const base = configFrom(options);
  const scope = scopeOf(nodes, options.anchorId ?? null);
  if (scope.length === 0) return [];
  const sizeOfNode = (node: IdeaNode) => base.sizeOf(node);
  const boxOf = (node: IdeaNode): Box => {
    const size = sizeOfNode(node);
    return { x: node.x, y: node.y, w: size.w, h: size.h };
  };
  // Urutan kelompok mengikuti posisi MASUKAN, bukan posisi hasil — supaya stabil.
  const origin = new Map(scope.map((node) => [node.id, { x: node.x, y: node.y }]));
  const orderKids = (kids: IdeaNode[], dir: Dir) => {
    const horiz = dir === "right" || dir === "left";
    const center = (node: IdeaNode) => {
      const spot = origin.get(node.id)!;
      const size = sizeOfNode(node);
      return horiz ? spot.y + size.h / 2 : spot.x + size.w / 2;
    };
    return [...kids].sort((a, b) => center(a) - center(b) || a.sortOrder - b.sortOrder);
  };
  const roots = rootsOf(scope);

  // Arah anak dibaca dari posisi masukan. Penataan diulang sampai arah yang
  // dibaca dari hasil sama dengan arah yang dipakai — itulah yang membuat
  // merapikan hasil sendiri tidak menggeser apa pun.
  let dirs = directionsOf(scope, boxOf);
  let result = new Map<string, Placed>();
  for (let round = 0; round < 6; round += 1) {
    result = layoutTree(scope, roots, {
      ...base,
      dirOf: (node) => dirs.get(node.id) ?? "right",
      orderKids,
    });
    const shifted = scope.map((node) => {
      const spot = result.get(node.id);
      return spot ? { ...node, x: spot.x, y: spot.y } : node;
    });
    const next = directionsOf(shifted, boxOf);
    let stable = true;
    for (const [id, dir] of next) {
      if (dirs.get(id) !== dir) {
        stable = false;
        break;
      }
    }
    dirs = next;
    if (stable) break;
  }
  return Array.from(result.values());
}

/**
 * SUSUN DARI AWAL: menata seluruh cabang di sekitar akar atau anchor menurut
 * satu arah. Arahnya tidak disimpan; hasilnya hanya posisi baru.
 * Dua sisi: anak-anak pertama dibagi bergantian (ganjil ke kiri/atas);
 * keturunannya mengikuti sisi induknya.
 */
export function computeLayout(
  nodes: IdeaNode[],
  options: LayoutOptions & { direction: Arrangement },
): Placed[] {
  const base = configFrom(options);
  const scope = scopeOf(nodes, options.anchorId ?? null);
  if (scope.length === 0) return [];
  const roots = rootsOf(scope);
  const kids = bucketOf(scope);
  const dirs = new Map<string, Dir>();
  const queue: string[] = [];
  const { direction } = options;
  const twoSides = direction === "twoH" || direction === "twoV";
  const pair: [Dir, Dir] = direction === "twoV" ? ["down", "up"] : ["right", "left"];

  for (const root of roots) {
    dirs.set(root.id, twoSides ? pair[0] : (direction as Dir));
    queue.push(root.id);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const parent = queue[head];
    const isRoot = roots.some((root) => root.id === parent);
    (kids.get(parent) ?? []).forEach((kid, index) => {
      if (dirs.has(kid.id)) return;
      let dir: Dir;
      if (!twoSides) dir = direction as Dir;
      else if (isRoot) dir = index % 2 === 0 ? pair[0] : pair[1];
      else dir = dirs.get(parent)!;
      dirs.set(kid.id, dir);
      queue.push(kid.id);
    });
  }

  return Array.from(
    layoutTree(scope, roots, {
      ...base,
      dirOf: (node) => dirs.get(node.id) ?? "right",
      orderKids: (list) => list,
    }).values(),
  );
}

/**
 * Posisi untuk cabang baru di bawah `parentId`: di sisi yang sama dengan
 * saudara terakhirnya, di ujung kelompok itu, berjarak `gapCross`, dan tidak
 * menumpuk kartu lain. Anak pertama ditaruh di sisi arah induknya.
 */
export function placeNewChild(
  nodes: IdeaNode[],
  parentId: string | null,
  sizeOf: (node: IdeaNode) => Size = estimateCardSize,
): { x: number; y: number } {
  const parent = parentId ? nodes.find((node) => node.id === parentId) : undefined;
  if (!parent) return { x: 0, y: 0 };

  const boxOf = (node: IdeaNode): Box => {
    const size = sizeOf(node);
    return { x: node.x, y: node.y, w: size.w, h: size.h };
  };
  const dirs = directionsOf(nodes, boxOf);
  const parentDir = dirs.get(parent.id) ?? "right";
  const siblings = bucketOf(nodes).get(parent.id) ?? [];
  const dir = siblings.length > 0 ? (dirs.get(siblings[siblings.length - 1].id) ?? parentDir) : parentDir;
  const group = siblings.filter((node) => (dirs.get(node.id) ?? parentDir) === dir);

  const horiz = dir === "right" || dir === "left";
  const depthGap = horiz ? GAPS.horizontal.depth : GAPS.vertical.depth;
  const crossGap = horiz ? GAPS.horizontal.cross : GAPS.vertical.cross;
  const size = { w: CARD_W, h: CARD_H };
  const pb = boxOf(parent);

  // Sumbu silang: di tengah induk bila belum ada saudara, atau di bawah/sebelah saudara terakhir.
  let cross: number;
  if (group.length === 0) {
    cross = horiz ? pb.y + pb.h / 2 - size.h / 2 : pb.x + pb.w / 2 - size.w / 2;
  } else {
    const ends = group.map((node) => {
      const s = sizeOf(node);
      return horiz ? node.y + s.h : node.x + s.w;
    });
    cross = Math.max(...ends) + crossGap;
  }
  let depth: number;
  if (dir === "right") depth = pb.x + pb.w + depthGap;
  else if (dir === "left") depth = pb.x - depthGap - size.w;
  else if (dir === "down") depth = pb.y + pb.h + depthGap;
  else depth = pb.y - depthGap - size.h;

  const spotOf = () => (horiz ? { x: depth, y: cross } : { x: cross, y: depth });
  const others = nodes.filter((node) => node.id !== parent.id);
  // Turun (atau geser ke samping) sampai tidak menumpuk apa pun.
  for (let guard = 0; guard < 200; guard += 1) {
    const spot = spotOf();
    const hit = others.find((node) => {
      const s = sizeOf(node);
      return (
        Math.min(spot.x + size.w, node.x + s.w) - Math.max(spot.x, node.x) > 0.5 &&
        Math.min(spot.y + size.h, node.y + s.h) - Math.max(spot.y, node.y) > 0.5
      );
    });
    if (!hit) break;
    const s = sizeOf(hit);
    cross = horiz ? hit.y + s.h + crossGap : hit.x + s.w + crossGap;
  }
  return spotOf();
}
