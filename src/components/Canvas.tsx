import { blockNativeSelection } from "@/lib/nativeSelection";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { LayoutMenu } from "@/components/LayoutMenu";
import { NodeCard } from "@/components/NodeCard";
import { CARD_H, CARD_W, directionsOf, visibleNodes } from "@/data/layout";
import type { IdeaNode } from "@/data/types";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

const MIN_ZOOM = 0.28;
/** Batas bawah zoom awal (fit). Zoom manual tidak dibatasi di sini. */
const FIT_MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.4;

type Grab = {
  node: IdeaNode;
  element: HTMLDivElement;
  x0: number;
  y0: number;
  nx0: number;
  ny0: number;
  moved: boolean;
};

/**
 * Kanvas: papan tempat cabang disusun, digeser, dan diperbesar.
 *
 * Dua hal yang sengaja dipisah supaya tetap terasa mulus:
 *   · menggeser kartu menulis langsung ke DOM (bukan lewat state React), supaya
 *     tidak ada render ulang di setiap gerakan tetikus; hasil akhirnya baru
 *     disimpan setelah tombol dilepas;
 *   · menggeser latar dan zoom memang lewat state, karena seluruh isi kanvas
 *     harus ikut bergerak.
 */
/**
 * Menu klik kanan kartu. Satu aksi: Rapikan cabang ini (aktif bila cabang punya anak).
 * Escape dan klik di luar menutup; fokus pindah ke aksi pertama saat dibuka.
 */
function NodeMenu({
  menu,
  hasKids,
  onClose,
}: {
  menu: { id: string; x: number; y: number };
  hasKids: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const ws = useWorkspace();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    rootRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) onClose();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [onClose]);

  return (
    <div
      ref={rootRef}
      className="node-menu"
      role="menu"
      aria-label={t("canvas.more")}
      style={{ left: menu.x, top: menu.y }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <button
        type="button"
        role="menuitem"
        className="layout-item"
        disabled={!hasKids}
        aria-disabled={!hasKids}
        onClick={() => {
          onClose();
          ws.tidyBranch();
        }}
      >
        {t("canvas.tidyBranch")}
      </button>
    </div>
  );
}

export function Canvas() {
  const ws = useWorkspace();
  const { t } = useI18n();

  const nodes = useMemo(() => visibleNodes(ws.activeNodes), [ws.activeNodes]);
  const kidsCount = useCallback(
    (id: string) => ws.activeNodes.filter((node) => node.parentId === id).length,
    [ws.activeNodes],
  );

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const edgesRef = useRef<SVGSVGElement | null>(null);

  const [view, setView] = useState({ x: 40, y: 40, z: 1 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [panning, setPanning] = useState(false);

  const viewRef = useRef(view);
  viewRef.current = view;

  const grabRef = useRef<Grab | null>(null);
  const panRef = useRef<{ x0: number; y0: number; px: number; py: number } | null>(null);
  /* Klik di latar kosong (bukan geseran) membatalkan seleksi. Dicatat saat tombol ditekan. */
  const bgDownRef = useRef<{ x: number; y: number } | null>(null);
  /* Menu klik kanan kartu: posisi relatif kanvas dan kartu yang dimaksud. */
  const [nodeMenu, setNodeMenu] = useState<{ id: string; x: number; y: number } | null>(null);

  /* Simpan posisi hasil tarikan. Dipakai dari listener jendela, jadi harus
     selalu menunjuk versi terbaru — bukan versi saat listener dipasang. */
  const commit = useRef<(positions: Array<{ id: string; x: number; y: number }>) => void>(() => {});
  commit.current = (positions) => ws.pinNodes(positions);

  /* ── Garis penghubung antar kartu ────────────────────────────────────────
     Dihitung dari posisi nyata elemen di DOM, sama seperti di prototipe.
     Jadi kartu yang tingginya berubah (penjelasan dibuka/ditutup) tetap
     tersambung dengan benar tanpa perlu tahu tingginya lebih dulu. */
  const drawEdges = useCallback(() => {
    const svg = edgesRef.current;
    const world = worldRef.current;
    if (!svg || !world) return;

    const spots = new Map<string, { x: number; y: number; w: number; h: number }>();
    world.querySelectorAll<HTMLElement>(".node").forEach((element) => {
      const id = element.dataset.node;
      if (!id) return;
      spots.set(id, {
        x: element.offsetLeft,
        y: element.offsetTop,
        w: element.offsetWidth,
        h: element.offsetHeight,
      });
    });

    // Arah tiap cabang memakai fungsi yang sama dengan Rapikan, supaya garis
    // selalu menempel di sisi kartu yang menghadap induknya.
    const boxOf = (node: IdeaNode) => {
      const spot = spots.get(node.id);
      return spot ?? { x: node.x, y: node.y, w: CARD_W, h: CARD_H };
    };
    const dirs = directionsOf(ws.activeNodes, boxOf);

    let out = "";
    ws.activeNodes.forEach((node) => {
      if (!node.parentId) return;
      const a = spots.get(node.parentId);
      const b = spots.get(node.id);
      if (!a || !b) return;
      const color = node.color ?? "#5c605c";
      const dir = dirs.get(node.id) ?? "right";
      if (dir === "right" || dir === "left") {
        // Sisi horizontal: kurva horizontal dari tengah tepi kartu.
        const x1 = dir === "right" ? a.x + a.w : a.x;
        const y1 = a.y + a.h / 2;
        const x2 = dir === "right" ? b.x : b.x + b.w;
        const y2 = b.y + b.h / 2;
        const dx = Math.max(34, Math.abs(x2 - x1) * 0.52);
        const sign = dir === "right" ? 1 : -1;
        out += `<path d="M${x1} ${y1} C${x1 + sign * dx} ${y1},${x2 - sign * dx} ${y2},${x2} ${y2}" stroke="${color}" opacity="0.9"/>`;
      } else {
        // Sisi vertikal: kurva vertikal dari tengah tepi atas/bawah kartu.
        const x1 = a.x + a.w / 2;
        const y1 = dir === "down" ? a.y + a.h : a.y;
        const x2 = b.x + b.w / 2;
        const y2 = dir === "down" ? b.y : b.y + b.h;
        const dy = Math.max(34, Math.abs(y2 - y1) * 0.52);
        const sign = dir === "down" ? 1 : -1;
        out += `<path d="M${x1} ${y1} C${x1} ${y1 + sign * dy},${x2} ${y2 - sign * dy},${x2} ${y2}" stroke="${color}" opacity="0.9"/>`;
      }
    });
    svg.innerHTML = out;
  }, [ws.activeNodes]);

  /* ── Fit: atur zoom supaya seluruh peta masuk layar ───────────────────── */
  const fitToView = useCallback(() => {
    const element = canvasRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    if (nodes.length === 0) {
      setView({ x: 40, y: 40, z: 1 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodes.forEach((node) => {
      // Lebar diukur dari elemennya kalau ada — kartu bisa lebih tinggi dari
      // perkiraan kalau penjelasannya panjang, tapi lebarnya selalu tetap.
      const width = element.querySelector<HTMLElement>(`[data-node="${node.id}"]`)?.offsetWidth ?? CARD_W;
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + width);
      maxY = Math.max(maxY, node.y + CARD_H);
    });

    const boxW = Math.max(1, maxX - minX);
    const boxH = Math.max(1, maxY - minY);
    // Batas bawah 0,55: di bawah itu teks kartu tidak terbaca. Zoom manual tetap sampai MIN_ZOOM.
    const scale = Math.max(FIT_MIN_ZOOM, Math.min((rect.width - 80) / boxW, (rect.height - 80) / boxH, 1.05));
    setView({
      x: (rect.width - boxW * scale) / 2 - minX * scale,
      y: (rect.height - boxH * scale) / 2 - minY * scale,
      z: scale,
    });
  }, [nodes]);

  /* Ukuran kanvas — dipakai kotak panduan di peta kecil. */
  useLayoutEffect(() => {
    const element = canvasRef.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setSize({ w: rect.width, h: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  /* Peta baru dibuka: langsung dipaskan ke layar, dan garisnya digambar. */
  useLayoutEffect(() => {
    fitToView();
    const id = requestAnimationFrame(drawEdges);
    return () => cancelAnimationFrame(id);
    // Sengaja hanya saat peta berganti — bukan setiap kali tata letak berubah,
    // supaya tampilan tidak melompat saat pengguna sedang bekerja.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws.activeMap?.id]);

  useLayoutEffect(() => {
    drawEdges();
  }, [drawEdges, view, ws.activeNodes]);

  /* ── Menggeser latar kanvas ───────────────────────────────────────────── */
  const onCanvasMouseDown = (event: React.MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest(".node") || target.closest(".canvas-foot") || target.closest(".minimap")) return;
    blockNativeSelection(event);
    bgDownRef.current = { x: event.clientX, y: event.clientY };
    panRef.current = { x0: event.clientX, y0: event.clientY, px: view.x, py: view.y };
    setPanning(true);
  };

  /* ── Menarik kartu dan menggeser latar ────────────────────────────────── */
  useEffect(() => {
    const move = (event: MouseEvent) => {
      const grab = grabRef.current;
      if (grab) {
        const dx = event.clientX - grab.x0;
        const dy = event.clientY - grab.y0;
        // Ambang 3px: klik biasa (untuk memilih) tidak boleh dianggap tarikan.
        if (!grab.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
        grab.moved = true;
        grab.element.classList.add("moving");

        // Dibagi zoom supaya kartu tetap mengikuti kursor pada perbesaran apa pun.
        const x = grab.nx0 + dx / viewRef.current.z;
        const y = grab.ny0 + dy / viewRef.current.z;
        grab.element.style.left = `${x}px`;
        grab.element.style.top = `${y}px`;
        drawEdges();
        return;
      }

      const pan = panRef.current;
      if (!pan) return;
      setView((current) => ({
        ...current,
        x: pan.px + (event.clientX - pan.x0),
        y: pan.py + (event.clientY - pan.y0),
      }));
    };

    const up = (event: MouseEvent) => {
      // Klik latar (gerak di bawah 4 px) membatalkan seleksi; geseran latar tidak.
      const down = bgDownRef.current;
      if (down && Math.abs(event.clientX - down.x) + Math.abs(event.clientY - down.y) < 4) {
        if (!grabRef.current) ws.selectNode(null);
      }
      bgDownRef.current = null;
      const grab = grabRef.current;
      if (grab) {
        if (grab.moved) {
          const x = parseFloat(grab.element.style.left) || grab.node.x;
          const y = parseFloat(grab.element.style.top) || grab.node.y;
          // Ditandai terkunci: tata letak otomatis tidak akan memindahkannya lagi.
          commit.current([{ id: grab.node.id, x, y }]);
        }
        grab.element.classList.remove("moving");
        grabRef.current = null;
      }
      panRef.current = null;
      setPanning(false);
    };

    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
    return () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
  }, [drawEdges, ws]);

  const startGrab = (event: React.MouseEvent, node: IdeaNode, element: HTMLDivElement | null) => {
    if (!element) return;
    grabRef.current = {
      node,
      element,
      x0: event.clientX,
      y0: event.clientY,
      nx0: parseFloat(element.style.left) || node.x,
      ny0: parseFloat(element.style.top) || node.y,
      moved: false,
    };
  };

  /* ── Zoom dengan gulir tetikus ────────────────────────────────────────── */
  useEffect(() => {
    const element = canvasRef.current;
    if (!element) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const mx = event.clientX - rect.left;
      const my = event.clientY - rect.top;
      setView((current) => {
        const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
        const z = clamp(current.z * factor);
        const ratio = z / current.z;
        return { z, x: mx - (mx - current.x) * ratio, y: my - (my - current.y) * ratio };
      });
    };

    // Didaftarkan langsung (bukan lewat React) supaya bisa menahan gulir halaman.
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  /* Zoom terhadap titik tengah — dipakai pintasan Ctrl +/− dan tombol ±. */
  const zoomBy = useCallback((factor: number) => {
    const element = canvasRef.current;
    const rect = element?.getBoundingClientRect();
    const mx = (rect?.width ?? 0) / 2;
    const my = (rect?.height ?? 0) / 2;
    setView((current) => {
      const z = clamp(current.z * factor);
      const ratio = z / current.z;
      return { z, x: mx - (mx - current.x) * ratio, y: my - (my - current.y) * ratio };
    });
  }, []);

  /* ── Pintasan papan ketik ─────────────────────────────────────────────── */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Escape: batalkan seleksi. Diabaikan bila menu atau dialog sedang terbuka
      // (mereka menangani Escape sendiri) dan saat sedang menulis.
      if (event.key === "Escape") {
        const active = document.activeElement;
        const typing =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          (active instanceof HTMLElement && active.isContentEditable);
        if (!event.defaultPrevented && !typing && !document.querySelector(".dialog")) {
          if (ws.activeNodeId) ws.selectNode(null);
        }
        return;
      }

      // Delete: hapus cabang yang sedang dipilih (asal tidak sedang menulis)
      if (event.key === "Delete") {
        const active = document.activeElement;
        const isTyping =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          (active instanceof HTMLElement && active.isContentEditable);
        if (!isTyping && ws.activeNodeId) {
          event.preventDefault();
          const nodeId = ws.activeNodeId;
          const node = ws.activeNodes.find((n) => n.id === nodeId);
          if (node) {
            ws.deleteNode(nodeId);
          }
        }
        return;
      }

      // Ctrl / Cmd + Z: batalkan tindakan kanvas terakhir. Saat sedang mengetik,
      // biarkan Ctrl+Z bawaan bekerja di kotak teks (judul atau penjelasan).
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z") {
        const active = document.activeElement;
        const typing =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          (active instanceof HTMLElement && active.isContentEditable);
        if (!typing) {
          event.preventDefault();
          void ws.undo();
        }
        return;
      }

      // Shift + R: rapikan kartu (tanpa mengubah kamera). Abaikan saat sedang menulis.
      if (event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === "r") {
        const active = document.activeElement;
        const typing =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          (active instanceof HTMLElement && active.isContentEditable);
        if (!typing) {
          event.preventDefault();
          ws.tidy();
        }
        return;
      }

      // Shift + A: cabang baru sebagai anak dari cabang yang dipilih.
      // Shift + E: kotak baru sebagai saudara (induk yang sama) dari cabang yang dipilih.
      if (event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        const key = event.key.toLowerCase();
        if (key === "a" || key === "e") {
          const active = document.activeElement;
          const typing =
            active instanceof HTMLInputElement ||
            active instanceof HTMLTextAreaElement ||
            (active instanceof HTMLElement && active.isContentEditable);
          if (!typing) {
            event.preventDefault();
            if (key === "a") {
              ws.createNode(ws.activeNodeId);
            } else if (ws.activeNodeId) {
              const selected = ws.activeNodes.find((node) => node.id === ws.activeNodeId);
              ws.createNode(selected?.parentId ?? null);
            }
          }
          return;
        }
      }

      // Ctrl / Cmd + M: tambah cabang baru di bawah cabang yang dipilih
      if ((event.ctrlKey || event.metaKey) && event.key === "m") {
        event.preventDefault();
        ws.createNode(ws.activeNodeId);
        return;
      }

      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key;
      // Diletakkan sebelum pemeriksaan "sedang menulis" supaya Ctrl +/− tetap
      // bekerja walau kursor sedang di kotak judul atau penjelasan.
      if (key === "-" || key === "_" || key === "Subtract") {
        event.preventDefault();
        zoomBy(1 / 1.18);
      } else if (key === "=" || key === "+" || key === "Add") {
        event.preventDefault();
        zoomBy(1.18);
      } else if (key === "0") {
        event.preventDefault();
        fitToView();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomBy, fitToView, ws]);

  /* ── Animasi susun otomatis (hanya lapisan tampilan) ───────────────────────
     Posisi akhir sudah disimpan sekali oleh workspace. Di sini kartu hanya
     bergeser dari posisi lama ke posisi baru lewat transisi CSS (260 ms,
     easeOutCubic). Mati bila kartu lebih dari 300 atau pengguna minta gerak
     dikurangi. Garis dihitung ulang tiap frame selama transisi. */
  const [, setAnimTick] = useState(0);
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const animOn =
    ws.tidyStamp > 0 &&
    ws.activeNodes.length <= 300 &&
    !reducedMotion &&
    Date.now() - ws.tidyStamp < 320;
  useEffect(() => {
    if (!ws.tidyStamp) return;
    const timer = window.setTimeout(() => setAnimTick((tick) => tick + 1), 320);
    let frame = 0;
    const started = performance.now();
    const loop = () => {
      drawEdges();
      if (performance.now() - started < 330) frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [ws.tidyStamp, drawEdges]);

  /* Pengukur kartu: ukuran yang benar-benar tampil dipakai saat merapikan. */
  const { registerMeasurer } = ws;
  useEffect(() => {
    registerMeasurer((id) => {
      const element = canvasRef.current?.querySelector<HTMLElement>(`[data-node="${id}"]`);
      return element ? { w: element.offsetWidth, h: element.offsetHeight } : undefined;
    });
  }, [registerMeasurer]);

  /* ── Peta kecil di pojok ──────────────────────────────────────────────── */
  const minimap = useMemo(() => {
    if (nodes.length === 0) return null;
    const pad = 14;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodes.forEach((node) => {
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + CARD_W);
      maxY = Math.max(maxY, node.y + 34);
    });
    const boxW = Math.max(1, maxX - minX);
    const boxH = Math.max(1, maxY - minY);
    const scale = Math.min((184 - pad * 2) / boxW, (124 - pad * 2) / boxH);
    const ox = pad + ((184 - pad * 2) - boxW * scale) / 2;
    const oy = pad + ((124 - pad * 2) - boxH * scale) / 2;
    const toMini = (x: number, y: number): [number, number] => [
      ox + (x - minX) * scale,
      oy + (y - minY) * scale,
    ];

    const viewX1 = (0 - view.x) / view.z;
    const viewY1 = (0 - view.y) / view.z;
    const viewX2 = (size.w - view.x) / view.z;
    const viewY2 = (size.h - view.y) / view.z;
    const [vx1, vy1] = toMini(viewX1, viewY1);
    const [vx2, vy2] = toMini(viewX2, viewY2);

    return (
      <>
        {nodes.map((node) => {
          const [x, y] = toMini(node.x, node.y);
          return (
            <rect
              key={node.id}
              x={x}
              y={y}
              width={Math.max(3, 212 * scale)}
              height={Math.max(2.5, 34 * scale)}
              rx="1.5"
              fill={node.color ?? "#5c605c"}
              opacity={node.id === ws.activeNodeId ? 0.95 : 0.42}
            />
          );
        })}
        <rect
          x={vx1}
          y={vy1}
          width={Math.max(4, vx2 - vx1)}
          height={Math.max(4, vy2 - vy1)}
          rx="2"
          fill="none"
          stroke="#5c605c"
          strokeWidth="1"
          strokeDasharray="3 2"
        />
      </>
    );
  }, [nodes, view, size, ws.activeNodeId]);

  /* Titik latar: jarak digandakan saat zoom di bawah 60% supaya tidak ramai. Radius tetap. */
  const dotStep = view.z < 0.6 ? 44 * view.z : 22 * view.z;

  /* Petunjuk kanvas hilang sendiri setelah beberapa detik. */
  const [hintOn, setHintOn] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setHintOn(false), 6000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div
      className={"canvas" + (panning ? " grabbing" : "")}
      ref={canvasRef}
      onMouseDown={onCanvasMouseDown}
      style={{
        backgroundSize: `${dotStep}px ${dotStep}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
      }}
    >
      {hintOn && <div className="hint">{t("canvas.hint")}</div>}

      {nodeMenu && (
        <NodeMenu
          menu={nodeMenu}
          hasKids={ws.activeNodes.some((node) => node.parentId === nodeMenu.id)}
          onClose={() => setNodeMenu(null)}
        />
      )}

      <div
        className={"world" + (animOn ? " tidy-anim" : "")}
        ref={worldRef}
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
      >
        <svg className="edges" ref={edgesRef} width="4000" height="3000" />
        {nodes.map((node) => (
          <NodeCard
            key={node.id}
            node={node}
            selected={node.id === ws.activeNodeId}
            kids={kidsCount(node.id)}
            onGrab={(event, element) => startGrab(event, node, element)}
            onSelect={() => ws.selectNode(node.id)}
            onContext={(event) => {
              ws.selectNode(node.id);
              const box = canvasRef.current?.getBoundingClientRect();
              const x = event.clientX - (box?.left ?? 0);
              const y = event.clientY - (box?.top ?? 0);
              setNodeMenu({ id: node.id, x, y });
            }}
            onToggleBody={() => ws.updateNode(node.id, { bodyHidden: !node.bodyHidden })}
            onToggleKids={() => ws.updateNode(node.id, { isCollapsed: !node.isCollapsed })}
            onAdd={() => ws.createNode(node.id)}
          />
        ))}
        {ws.activeNodes.length === 0 && (
          <p className="empty" style={{ position: "absolute", left: 340, top: 120 }}>
            {t("empty.noBranches")}
          </p>
        )}
      </div>

      <div className="canvas-foot">
        <button data-zoom="out" onClick={() => zoomBy(1 / 1.18)}>
          −
        </button>
        <span className="zoombox">{Math.round(view.z * 100)}%</span>
        <button data-zoom="in" onClick={() => zoomBy(1.18)}>
          +
        </button>
        <button data-zoom="reset" onClick={fitToView}>
          {t("head.fit")}
        </button>
        <button
          data-act="tidy"
          title={t("canvas.tidyHelp")}
          aria-keyshortcuts="Shift+R"
          onClick={ws.tidy}
        >
          {t("canvas.tidy")}
        </button>
        <LayoutMenu />
      </div>

      <div className="minimap">
        <svg viewBox="0 0 184 124" preserveAspectRatio="xMidYMid meet">
          {minimap}
        </svg>
      </div>
    </div>
  );
}

function clamp(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}
