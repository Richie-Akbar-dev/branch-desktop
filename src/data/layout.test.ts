import { describe, expect, it } from "vitest";
import type { IdeaNode } from "./types";
import {
  CARD_H,
  CARD_W,
  computeLayout,
  directionsOf,
  estimateCardSize,
  placeNewChild,
  sectorOf,
  tidyLayout,
  type Arrangement,
  type Dir,
} from "./layout";

/* Generator acak berbenih (LCG) supaya hasilnya bisa diulang. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function node(partial: Partial<IdeaNode> & { id: string }): IdeaNode {
  return {
    mapId: "m",
    parentId: null,
    title: partial.id,
    body: "",
    color: null,
    x: 0,
    y: 0,
    sortOrder: 0,
    isCollapsed: false,
    bodyHidden: false,
    pinned: false,
    version: 1,
    createdAt: 0,
    updatedAt: 0,
    ...partial,
  };
}

/** Pohon acak: root "r", anak 1–4 per induk, posisi kasar acak di sekitar induk. */
function randomTree(seed: number, size: number): IdeaNode[] {
  const rand = rng(seed);
  const out: IdeaNode[] = [node({ id: "r", x: 0, y: 0, sortOrder: 0 })];
  let counter = 0;
  const queue = ["r"];
  while (queue.length > 0 && out.length < size) {
    const parentId = queue.shift()!;
    const parent = out.find((item) => item.id === parentId)!;
    const kids = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < kids && out.length < size; k += 1) {
      counter += 1;
      const id = `n${counter}`;
      const angle = rand() * Math.PI * 2;
      const dist = 150 + rand() * 400;
      out.push(
        node({
          id,
          parentId,
          sortOrder: k,
          x: Math.round(parent.x + Math.cos(angle) * dist),
          y: Math.round(parent.y + Math.sin(angle) * dist),
          body: rand() > 0.6 ? "uraian ".repeat(Math.floor(rand() * 20)) : "",
        }),
      );
      queue.push(id);
    }
  }
  return out;
}

function applyPlaced(nodes: IdeaNode[], placed: Array<{ id: string; x: number; y: number }>): IdeaNode[] {
  const byId = new Map(placed.map((item) => [item.id, item]));
  return nodes.map((item) => {
    const spot = byId.get(item.id);
    return spot ? { ...item, x: spot.x, y: spot.y } : item;
  });
}

function overlaps(nodes: IdeaNode[]): number {
  let count = 0;
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      const sa = estimateCardSize(a);
      const sb = estimateCardSize(b);
      const ox = Math.min(a.x + sa.w, b.x + sb.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + sa.h, b.y + sb.h) - Math.max(a.y, b.y);
      if (ox > 0.5 && oy > 0.5) count += 1;
    }
  }
  return count;
}

function dirsOf(nodes: IdeaNode[]) {
  return directionsOf(nodes, (n) => {
    const s = estimateCardSize(n);
    return { x: n.x, y: n.y, w: s.w, h: s.h };
  });
}

describe("estimateCardSize", () => {
  it("lebar tetap; tinggi bertambah hanya bila penjelasan tampil", () => {
    expect(estimateCardSize(node({ id: "a" }))).toEqual({ w: CARD_W, h: CARD_H });
    const withBody = node({ id: "b", body: "<p>".concat("kata ".repeat(40), "</p>") });
    expect(estimateCardSize(withBody).h).toBeGreaterThan(CARD_H);
    expect(estimateCardSize({ ...withBody, bodyHidden: true })).toEqual({ w: CARD_W, h: CARD_H });
  });
});

describe("sectorOf", () => {
  const parent = { x: 0, y: 0, w: 212, h: 110 };
  it("menentukan sisi dari tepi terdekat", () => {
    expect(sectorOf(parent, { x: 252, y: 0, w: 212, h: 110 }, "up")).toBe("right");
    expect(sectorOf(parent, { x: -252, y: 0, w: 212, h: 110 }, "up")).toBe("left");
    expect(sectorOf(parent, { x: 0, y: 190, w: 212, h: 110 }, "right")).toBe("down");
  });
  it("histeresis: jarak hampir sama memakai arah induk", () => {
    // Jarak ke tepi bawah 42 px vs jarak ke tepi kanan 40 px: selisih 5% → seri.
    expect(sectorOf(parent, { x: 252, y: 110 + 42, w: 212, h: 110 }, "up")).toBe("up");
    expect(sectorOf(parent, { x: 252, y: 110 + 42, w: 212, h: 110 }, "left")).toBe("left");
  });
  it("tumpang-tindih di kedua sumbu memakai arah induk", () => {
    expect(sectorOf(parent, { x: 10, y: 10, w: 50, h: 50 }, "left")).toBe("left");
  });
});

describe("tidyLayout", () => {
  it("tidak ada kartu yang saling menimpa (sepuluh pohon acak)", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const nodes = randomTree(seed, 15);
      const placed = tidyLayout(nodes);
      expect(overlaps(applyPlaced(nodes, placed))).toBe(0);
    }
  });

  it("idempoten: merapikan hasilnya sendiri tidak menggeser apa pun", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const nodes = randomTree(seed, 15);
      const once = applyPlaced(nodes, tidyLayout(nodes));
      const twice = tidyLayout(once);
      for (const spot of twice) {
        const before = once.find((item) => item.id === spot.id)!;
        expect(Math.abs(before.x - spot.x)).toBe(0);
        expect(Math.abs(before.y - spot.y)).toBe(0);
      }
    }
  });

  it("akar tidak bergerak; arah anak tidak berpindah sektor setelah dirapikan", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const nodes = randomTree(seed, 15);
      const before = dirsOf(nodes);
      const placed = tidyLayout(nodes);
      const after = applyPlaced(nodes, placed);
      const root = nodes.find((item) => item.parentId === null)!;
      const rootSpot = placed.find((item) => item.id === root.id)!;
      expect(rootSpot.x).toBe(root.x);
      expect(rootSpot.y).toBe(root.y);
      const dirsAfter = dirsOf(after);
      for (const item of nodes) {
        if (!item.parentId) continue;
        expect(dirsAfter.get(item.id)).toBe(before.get(item.id) as Dir);
      }
    }
  });

  it("anchor tidak bergerak dan cabang di luar subpohonnya tidak tersentuh", () => {
    const nodes = randomTree(7, 15);
    const anchor = nodes.find((item) => item.parentId === "r")!;
    const placed = tidyLayout(nodes, { anchorId: anchor.id });
    const moved = new Map(placed.map((item) => [item.id, item]));
    expect(moved.get(anchor.id)).toEqual({ id: anchor.id, x: anchor.x, y: anchor.y });
    const outside = nodes.filter((item) => item.id !== "r" && !placed.some((p) => p.id === item.id));
    expect(outside.length).toBe(0);
  });

  it("dua sisi buatan tangan tetap dua sisi", () => {
    const nodes = [
      node({ id: "r", x: 0, y: 0 }),
      node({ id: "l", parentId: "r", sortOrder: 0, x: -340, y: 0 }),
      node({ id: "k", parentId: "r", sortOrder: 1, x: 340, y: 0 }),
    ];
    const placed = applyPlaced(nodes, tidyLayout(nodes));
    const dirs = dirsOf(placed);
    expect(dirs.get("l")).toBe("left");
    expect(dirs.get("k")).toBe("right");
  });

  it("jarak antarkartu dalam kelompok sama (kartu daun, tanpa penjelasan)", () => {
    const nodes = [
      node({ id: "r", x: 0, y: 0 }),
      ...[0, 1, 2, 3].map((i) => node({ id: `c${i}`, parentId: "r", sortOrder: i, x: 300, y: (i - 1.5) * 150 })),
    ];
    const placed = tidyLayout(nodes);
    const ys = placed
      .filter((item) => item.id !== "r")
      .map((item) => item.y)
      .sort((a, b) => a - b);
    const gaps = ys.slice(1).map((y, i) => y - ys[i] - CARD_H);
    expect(new Set(gaps).size).toBe(1);
    expect(gaps[0]).toBe(80);
    const xs = new Set(placed.filter((item) => item.id !== "r").map((item) => item.x));
    expect(xs.size).toBe(1);
  });

  it("induk berada di tengah kelompoknya", () => {
    const nodes = [
      node({ id: "r", x: 0, y: 0 }),
      ...[0, 1, 2].map((i) => node({ id: `c${i}`, parentId: "r", sortOrder: i, x: 300, y: (i - 1) * 150 })),
    ];
    const placed = tidyLayout(nodes);
    const kids = placed.filter((item) => item.id !== "r");
    const top = Math.min(...kids.map((item) => item.y));
    const bottom = Math.max(...kids.map((item) => item.y)) + CARD_H;
    const mid = (top + bottom) / 2;
    expect(Math.abs(mid - (0 + CARD_H / 2))).toBeLessThanOrEqual(2);
  });

  it("urutan sortOrder dan tidak berubah", () => {
    const nodes = randomTree(3, 15);
    const before = nodes.map((item) => [item.id, item.sortOrder]);
    tidyLayout(nodes);
    expect(nodes.map((item) => [item.id, item.sortOrder])).toEqual(before);
  });

  it("cabang yatim dan siklus tidak membuat fungsi menggantung", () => {
    const nodes = [
      node({ id: "r", x: 0, y: 0 }),
      node({ id: "a", parentId: "r", sortOrder: 0, x: 300, y: 0 }),
      node({ id: "yatim", parentId: "hilang", sortOrder: 0, x: 0, y: 300 }),
      node({ id: "s1", parentId: "s2", sortOrder: 0, x: 0, y: 500 }),
      node({ id: "s2", parentId: "s1", sortOrder: 0, x: 0, y: 600 }),
    ];
    const placed = tidyLayout(nodes);
    const ids = placed.map((item) => item.id).sort();
    expect(ids).toEqual(["a", "r", "yatim"]);
  });

  it("random berbenih: seratus pohon, tanpa tumpang-tindih dan idempoten", () => {
    for (let seed = 100; seed < 200; seed += 1) {
      const nodes = randomTree(seed, 8 + (seed % 12));
      const once = applyPlaced(nodes, tidyLayout(nodes));
      expect(overlaps(once)).toBe(0);
      const again = tidyLayout(once);
      expect(again.every((spot) => {
        const before = once.find((item) => item.id === spot.id)!;
        return before.x === spot.x && before.y === spot.y;
      })).toBe(true);
    }
  });
});

describe("sektor setelah susun dari awal lalu dirapikan", () => {
  it("arah tidak berubah untuk setiap arah susun (300 pohon acak)", () => {
    const modes: Arrangement[] = ["right", "left", "down", "up", "twoH", "twoV"];
    for (let seed = 1; seed <= 300; seed += 1) {
      const nodes = randomTree(seed, 5 + (seed % 26));
      const laid = computeLayout(nodes, { direction: modes[seed % modes.length] });
      const base = applyPlaced(nodes, laid);
      const before = dirsOf(base);
      const after = applyPlaced(base, tidyLayout(base));
      const dirsAfter = dirsOf(after);
      for (const item of base) {
        if (!item.parentId) continue;
        expect(dirsAfter.get(item.id)).toBe(before.get(item.id));
      }
    }
  });
});

describe("computeLayout", () => {
  const tree = () => [
    node({ id: "r", x: 500, y: 500 }),
    node({ id: "a", parentId: "r", sortOrder: 0 }),
    node({ id: "b", parentId: "r", sortOrder: 1 }),
    node({ id: "c", parentId: "a", sortOrder: 0 }),
  ];

  it("kanan: semua anak di kanan induk dan akar tetap", () => {
    const placed = computeLayout(tree(), { direction: "right" });
    const at = (id: string) => placed.find((item) => item.id === id)!;
    expect(at("r")).toMatchObject({ x: 500, y: 500 });
    expect(at("a").x).toBeGreaterThan(at("r").x);
    expect(at("b").x).toBe(at("a").x);
    expect(overlaps(applyPlaced(tree(), placed))).toBe(0);
  });

  it("bawah: anak di bawah induk", () => {
    const placed = computeLayout(tree(), { direction: "down" });
    const at = (id: string) => placed.find((item) => item.id === id)!;
    expect(at("a").y).toBeGreaterThan(at("r").y);
    expect(at("b").y).toBe(at("a").y);
  });

  it("dua sisi kiri-kanan: anak pertama kanan, kedua kiri", () => {
    const placed = computeLayout(tree(), { direction: "twoH" });
    const at = (id: string) => placed.find((item) => item.id === id)!;
    expect(at("a").x).toBeGreaterThan(at("r").x);
    expect(at("b").x).toBeLessThan(at("r").x);
    expect(overlaps(applyPlaced(tree(), placed))).toBe(0);
  });
});

describe("placeNewChild", () => {
  it("anak pertama berada di sisi arah induknya, tidak menumpuk", () => {
    const nodes = [node({ id: "r", x: 0, y: 0 })];
    const spot = placeNewChild(nodes, "r");
    expect(spot.x).toBe(CARD_W + 40);
    expect(spot.y).toBe(0);
  });

  it("anak berikutnya di bawah saudara terakhir, berjarak 80 px", () => {
    const nodes = [
      node({ id: "r", x: 0, y: 0 }),
      node({ id: "a", parentId: "r", sortOrder: 0, x: 252, y: 0 }),
    ];
    const spot = placeNewChild(nodes, "r");
    expect(spot.x).toBe(252);
    expect(spot.y).toBe(CARD_H + 80);
  });
});

describe("collapsedMode", () => {
  it("compact: anak cabang yang diciutkan tidak ikut ditata", () => {
    const nodes = [
      node({ id: "r", x: 0, y: 0 }),
      node({ id: "a", parentId: "r", sortOrder: 0, x: 300, y: 0, isCollapsed: true }),
      node({ id: "k", parentId: "a", sortOrder: 0, x: 600, y: 0 }),
    ];
    const reserve = tidyLayout(nodes).map((item) => item.id).sort();
    const compact = tidyLayout(nodes, { collapsedMode: "compact" }).map((item) => item.id).sort();
    expect(reserve).toEqual(["a", "k", "r"]);
    expect(compact).toEqual(["a", "r"]);
  });
});
