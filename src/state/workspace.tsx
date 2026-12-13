/**
 * Sumber kebenaran tunggal untuk seluruh aplikasi.
 *
 * Pola yang dipakai: seluruh data dimuat sekali di awal, lalu setiap perubahan
 * langsung mengubah keadaan di memori DAN menuliskannya ke SQLite. Untuk aplikasi
 * satu orang di satu laptop, cara ini jauh lebih sederhana daripada memuat per
 * halaman — dan menghilangkan seluruh kelas bug "data belum termuat".
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { initDatabase } from "@/db/client";
import { useI18n } from "@/i18n";
import {
  applyLayout,
  computeLayout,
  descendantIds,
  estimateCardSize,
  placeNewChild,
  scopeOf,
  tidyLayout,
  type Arrangement,
} from "@/data/layout";
import { colorFor, repo, stripHtml } from "@/data/repo";

import type {
  Folder,
  IconSize,
  IdeaMap,
  IdeaNode,
  LibraryFilter,
  SearchHit,
} from "@/data/types";

export type Screen = "library" | "workspace" | "settings";

/** Status penyimpanan untuk indikator di pojok kiri bawah. */
export type SaveState = "saved" | "saving" | "error";

export type DialogRequest =
  | { kind: "confirm"; title: string; message: string; yes: string; confirmLabel?: string; onYes: () => void }
  | { kind: "prompt"; title: string; value: string; onOk: (value: string) => void }
  | {
      kind: "choose";
      title: string;
      options: Array<{ id: string; label: string; color: string }>;
      onOk: (id: string) => void;
    };

type WorkspaceValue = {
  ready: boolean;
  error: string | null;
  /** Memuat ulang seluruh data dari database. */
  reload: () => Promise<void>;

  /* ── Data ─────────────────────────────────────────────────────────── */
  maps: IdeaMap[];
  nodes: IdeaNode[];
  folders: Folder[];
  tagsOf: (nodeId: string) => string[];

  /* ── Layar dan navigasi ───────────────────────────────────────────── */
  screen: Screen;
  goLibrary: () => void;
  goSettings: () => void;
  openMap: (id: string) => void;

  activeMap: IdeaMap | null;
  activeNodes: IdeaNode[];
  activeNode: IdeaNode | null;
  activeNodeId: string | null;
  /** Memilih kartu, atau membatalkan pilihan bila null. */
  selectNode: (id: string | null) => void;

  /* ── Keadaan dasbor ───────────────────────────────────────────────── */
  filter: LibraryFilter;
  setFilter: (filter: LibraryFilter) => void;
  folderId: string | null;
  setFolderId: (id: string | null) => void;
  libQuery: string;
  setLibQuery: (q: string) => void;
  iconSize: IconSize;
  setIconSize: (size: IconSize) => void;
  /** Map yang baru dibuat dan kolom namanya sedang menunggu diisi. null = tidak ada. */
  freshMapId: string | null;
  clearFreshMap: () => void;

  /* ── Map ──────────────────────────────────────────────────────────── */
  createMap: (folderId?: string | null) => void;
  renameMap: (id: string, title: string) => void;
  saveState: SaveState;
  deleteMap: (id: string) => void;
  duplicateMap: (id: string) => void;
  toggleFavorite: (id: string) => void;
  moveMapToFolder: (id: string, folderId: string | null) => void;

  /* ── Folder ───────────────────────────────────────────────────────── */
  createFolder: (parentId?: string | null) => void;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;

  /* ── Cabang ───────────────────────────────────────────────────────── */
  createNode: (parentId: string | null) => void;
  updateNode: (id: string, patch: Partial<IdeaNode>) => void;
  deleteNode: (id: string) => void;
  moveNode: (id: string, parentId: string | null) => boolean;
  reorderNode: (id: string, direction: -1 | 1) => void;
  setNodeTags: (id: string, names: string[]) => void;
  pinNodes: (positions: Array<{ id: string; x: number; y: number }>) => void;
  /** Rapikan: menata SELURUH peta, apa pun seleksinya. Kamera tidak disentuh. */
  tidy: () => void;
  /** Rapikan cabang ini: hanya subpohon cabang terpilih, dengan cabang itu sebagai jangkar. */
  tidyBranch: () => void;
  /** Waktu (ms) terakhir susun otomatis mengubah posisi; 0 = belum pernah. */
  tidyStamp: number;
  /** Susun dari awal menurut satu arah. Arahnya tidak disimpan. */
  arrangeFrom: (direction: Arrangement) => void;
  /** Kanvas mendaftarkan cara mengukur kartu yang sebenarnya tampil di layar. */
  registerMeasurer: (measure: (id: string) => { w: number; h: number } | undefined) => void;
  autoArrange: boolean;
  setAutoArrange: (on: boolean) => void;
  /** Ctrl+Z khusus kanvas: membatalkan tindakan kanvas terakhir. */
  undo: () => Promise<void>;

  /* ── Pencarian ────────────────────────────────────────────────────── */
  search: (query: string) => SearchHit[];
  openHit: (hit: SearchHit) => void;

  /* ── Dialog dan pesan ─────────────────────────────────────────────── */
  dialog: DialogRequest | null;
  closeDialog: () => void;
  askConfirm: (
    title: string,
    message: string,
    onYes: () => void,
    confirmLabel?: string,
  ) => void;
  askPrompt: (title: string, value: string, onOk: (value: string) => void) => void;
  askChoose: (
    title: string,
    options: Array<{ id: string; label: string; color: string }>,
    onOk: (id: string) => void,
  ) => void;

  toast: string | null;
  say: (message: string) => void;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

/** Mengurutkan cabang dari induk ke anak, supaya saat dipulihkan induknya lebih dulu. */
function orderByDepth(items: IdeaNode[], all: IdeaNode[]): IdeaNode[] {
  const parentOf = new Map(all.map((node) => [node.id, node.parentId]));
  const depthOf = (node: IdeaNode): number => {
    let depth = 0;
    let parent = node.parentId;
    while (parent && parentOf.has(parent) && depth <= all.length) {
      depth += 1;
      parent = parentOf.get(parent) ?? null;
    }
    return depth;
  };
  return [...items].sort((a, b) => depthOf(a) - depthOf(b));
}

export function useWorkspace(): WorkspaceValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace harus dipakai di dalam WorkspaceProvider");
  return value;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  /* Provider ini berada DI DALAM I18nProvider, jadi teks yang disimpan ke
     database (judul map baru, nama cabang baru) mengikuti bahasa yang aktif. */
  const { t } = useI18n();

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [maps, setMaps] = useState<IdeaMap[]>([]);
  const [nodes, setNodes] = useState<IdeaNode[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tagsByNode, setTagsByNode] = useState<Record<string, string[]>>({});

  const [screen, setScreen] = useState<Screen>("library");
  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);

  const [filter, setFilter] = useState<LibraryFilter>("all");

  // Pelacak simpan: menghitung penulisan yang belum selesai. Indikator "Menyimpan…"
  // tampil selama masih ada yang berjalan, dan "Tersimpan" setelah semuanya selesai.
  const pendingSaves = useRef(0);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const trackSave = useCallback((work: Promise<unknown>) => {
    pendingSaves.current += 1;
    setSaveState("saving");
    work.then(
      () => {
        pendingSaves.current -= 1;
        if (pendingSaves.current === 0) setSaveState("saved");
      },
      () => {
        pendingSaves.current -= 1;
        setSaveState("error");
      },
    );
  }, []);

  /**
   * Semua penulisan ke database lewat `store`, supaya indikator "Menyimpan…"
   * mencakup SEMUA penyimpanan (bukan hanya judul dan cabang).
   */
  const store = useMemo(() => {
    const writes = new Set([
      "createMap", "updateMap", "deleteMap", "duplicateMap", "markOpened",
      "createFolder", "updateFolder", "deleteFolder",
      "createNode", "updateNode", "deleteNode", "restoreNodes", "savePositions", "moveNode",
      "setNodeTags", "setSetting",
    ]);
    return new Proxy(repo, {
      get(target, prop, receiver) {
        const value = Reflect.get(target, prop, receiver);
        if (typeof prop === "string" && writes.has(prop) && typeof value === "function") {
          return (...args: unknown[]) => {
            const result = (value as (...a: unknown[]) => Promise<unknown>).apply(target, args);
            trackSave(result);
            return result;
          };
        }
        return value;
      },
    }) as typeof repo;
  }, [trackSave]);

  // Susun otomatis: pengaturan tersimpan (satu kali pilih). Saat aktif, setiap
  // perubahan posisi atau struktur di map aktif dirapikan ulang.
  const [autoArrange, setAutoArrangeState] = useState(false);
  useEffect(() => {
    void repo
      .getSetting("autoArrange")
      .then((value) => setAutoArrangeState(value === "on"))
      .catch(() => undefined);
  }, []);

  const setAutoArrange = useCallback(
    (on: boolean) => {
      setAutoArrangeState(on);
      void store.setSetting("autoArrange", on ? "on" : "off");
    },
    [store],
  );

  const [folderId, setFolderId] = useState<string | null>(null);
  const [libQuery, setLibQuery] = useState("");
  const [iconSize, setIconSize] = useState<IconSize>("medium");
  const [freshMapId, setFreshMapId] = useState<string | null>(null);

  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  /* Riwayat Ctrl+Z khusus kanvas. Setiap entri berisi cara membalik satu tindakan.
     Dikosongkan saat berpindah map, supaya tidak membalik perubahan di map lain. */
  const undoStack = useRef<Array<() => Promise<void>>>([]);
  /* Selalu menunjuk ke data terbaru, dipakai untuk mencatat keadaan sebelum diubah. */
  const nodesRef = useRef<IdeaNode[]>([]);
  nodesRef.current = nodes;

  const say = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  /* ── Penyiapan awal ─────────────────────────────────────────────────── */
  /** Muat seluruh isi database ke memori. Dipanggil sekali di awal, dan lagi
      sesudah tindakan yang mengubah banyak data sekaligus (mis. data contoh
      dihapus dari halaman Pengaturan). */
  const load = useCallback(async () => {
    try {
      await initDatabase();
      const [allMaps, allNodes, allFolders, allTags] = await Promise.all([
        repo.listAllMaps(),
        repo.listAllNodes(),
        repo.listFolders(),
        repo.tagMapAll(),
      ]);
      setMaps(allMaps);
      setNodes(allNodes);
      setFolders(allFolders);
      setTagsByNode(allTags);
      setReady(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /* ── Turunan ────────────────────────────────────────────────────────── */
  const activeMap = useMemo(
    () => maps.find((map) => map.id === activeMapId) ?? null,
    [maps, activeMapId],
  );
  const activeNodes = useMemo(
    () => nodes.filter((node) => node.mapId === activeMapId),
    [nodes, activeMapId],
  );
  const activeNode = useMemo(
    () => activeNodes.find((node) => node.id === activeNodeId) ?? null,
    [activeNodes, activeNodeId],
  );
  const tagsOf = useCallback((nodeId: string) => tagsByNode[nodeId] ?? [], [tagsByNode]);

  /* ── Bantuan penulisan ke database ──────────────────────────────────── */
  /* Memuat ulang tag dari SEMUA map. Versi per-map dulu mengganti seluruh state
     dengan tag satu map, sehingga tag map lain hilang dari UI dan pencarian. */
  const persistTags = useCallback(async () => {
    setTagsByNode(await repo.tagMapAll());
  }, []);

  /* ── Navigasi ───────────────────────────────────────────────────────── */
  const goLibrary = useCallback(() => {
    setScreen("library");
    setActiveNodeId(null);
  }, []);

  const goSettings = useCallback(() => setScreen("settings"), []);

  /**
   * Map yang posisinya belum pernah ditata (kartu cabang masih di 0,0) diberi
   * susunan awal sekali, lalu disimpan. Kartu yang sudah pernah tampil tidak
   * disentuh — hasil merapikan tetap dipertahankan saat map dibuka lagi.
   */
  const seedIfNeeded = useCallback((mapId: string) => {
    const inMap = nodesRef.current.filter((node) => node.mapId === mapId);
    const unplaced = inMap.some((node) => node.parentId !== null && !node.pinned && node.x === 0 && node.y === 0);
    if (!unplaced) return;
    const placed = applyLayout(inMap, false);
    if (placed.length === 0) return;
    const byId = new Map(placed.map((item) => [item.id, item]));
    setNodes((current) =>
      current.map((node) => {
        const spot = byId.get(node.id);
        return spot ? { ...node, x: spot.x, y: spot.y, pinned: false } : node;
      }),
    );
    void store.savePositions(placed.map(({ id, x, y }) => ({ id, x, y })), false);
  }, [store]);

  const openMap = useCallback(
    (id: string) => {
      undoStack.current = [];
      void store.markOpened(id);
      setMaps((current) =>
        current.map((map) => (map.id === id ? { ...map, lastOpenedAt: Date.now() } : map)),
      );
      setActiveMapId(id);
      setActiveNodeId(null);
      setScreen("workspace");
      seedIfNeeded(id);
    },
    [seedIfNeeded],
  );

  const selectNode = useCallback((id: string | null) => setActiveNodeId(id), []);

  /* ── Dialog ─────────────────────────────────────────────────────────── */
  const closeDialog = useCallback(() => setDialog(null), []);
  const askConfirm = useCallback(
    (title: string, message: string, onYes: () => void, confirmLabel?: string) =>
      setDialog({ kind: "confirm", title, message, yes: title, confirmLabel, onYes }),
    [],
  );
  const askPrompt = useCallback(
    (title: string, value: string, onOk: (value: string) => void) =>
      setDialog({ kind: "prompt", title, value, onOk }),
    [],
  );
  const askChoose = useCallback(
    (
      title: string,
      options: Array<{ id: string; label: string; color: string }>,
      onOk: (id: string) => void,
    ) => setDialog({ kind: "choose", title, options, onOk }),
    [],
  );

  /* ── Map ────────────────────────────────────────────────────────────── */
  const createMap = useCallback(
    (into: string | null = null) => {
      void (async () => {
        const map = await store.createMap({
          title: t("map.untitled"),
          folderId: into,
          color: colorFor(maps.length),
        });
        await store.createNode({
          mapId: map.id,
          parentId: null,
          title: t("node.centralIdea"),
          color: colorFor(maps.length),
        });
        const [fresh, allNodes] = await Promise.all([repo.listAllMaps(), repo.listAllNodes()]);
        setMaps(fresh);
        setNodes(allNodes);
        // Kolom nama kartu baru langsung aktif; tetap di dasbor, tidak membuka kanvas.
        setFreshMapId(map.id);
        say(t("toast.newMap"));
      })();
    },
    [maps.length, say],
  );

  const patchMap = useCallback(
    (id: string, patch: Partial<IdeaMap>) => {
      setMaps((current) =>
        current.map((map) => (map.id === id ? { ...map, ...patch, updatedAt: Date.now() } : map)),
      );
      void store
        .updateMap(id, patch)
        .then(() => repo.listAllMaps())
        .then(setMaps);
    },
    [],
  );

  const renameMap = useCallback(
    (id: string, title: string) => patchMap(id, { title: title || t("map.untitled") }),
    [patchMap, t],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      const map = maps.find((item) => item.id === id);
      if (!map) return;
      patchMap(id, { isFavorite: !map.isFavorite });
      say(map.isFavorite ? t("toast.unfav") : t("toast.fav"));
    },
    [maps, patchMap, say, t],
  );

  const moveMapToFolder = useCallback(
    (id: string, into: string | null) => {
      patchMap(id, { folderId: into });
      // Tujuannya disebutkan supaya jelas pindah ke mana — sama seperti di prototipe.
      const where = into
        ? (folders.find((folder) => folder.id === into)?.name ?? t("nav.allMaps"))
        : t("nav.allMaps");
      say(`${t("toast.moved")} → ${where}`);
    },
    [folders, patchMap, say, t],
  );

  const deleteMap = useCallback(
    (id: string) => {
      setMaps((current) => current.filter((map) => map.id !== id));
      setNodes((current) => current.filter((node) => node.mapId !== id));
      if (activeMapId === id) {
        setActiveMapId(null);
        setScreen("library");
      }
      void store.deleteMap(id);
      say(t("toast.mapDeleted"));
    },
    [activeMapId, say, t],
  );

  const duplicateMap = useCallback(
    (id: string) => {
      void (async () => {
        const copy = await store.duplicateMap(id, t("map.copySuffix"));
        if (!copy) return;
        const [fresh, allNodes] = await Promise.all([repo.listAllMaps(), repo.listAllNodes()]);
        setMaps(fresh);
        setNodes(allNodes);
        say(t("toast.duplicated"));
      })();
    },
    [say],
  );

  /* ── Folder ─────────────────────────────────────────────────────────── */
  const createFolder = useCallback(
    (parentId: string | null = null) => {
      askPrompt(t("lib.folderName"), "", (value) => {
        const clean = value.trim();
        if (!clean) return;
        void (async () => {
          await store.createFolder({ name: clean, parentId, color: colorFor(folders.length) });
          setFolders(await repo.listFolders());
          say(t("toast.folderNew"));
        })();
      });
    },
    [askPrompt, folders.length, say, t],
  );

  const renameFolder = useCallback(
    (id: string, name: string) => {
      setFolders((current) =>
        current.map((folder) => (folder.id === id ? { ...folder, name } : folder)),
      );
      void store.updateFolder(id, { name });
      say(t("toast.renamed"));
    },
    [say],
  );

  const deleteFolder = useCallback(
    (id: string) => {
      void (async () => {
        await store.deleteFolder(id);
        const [freshMaps, freshFolders] = await Promise.all([
          repo.listAllMaps(),
          repo.listFolders(),
        ]);
        setMaps(freshMaps);
        setFolders(freshFolders);
        setFolderId((current) => (current === id ? null : current));
        say(t("toast.folderDeleted"));
      })();
    },
    [say],
  );

  /* ── Cabang ─────────────────────────────────────────────────────────── */
  const createNode = useCallback(
    (parentId: string | null) => {
      const mapId = activeMapId;
      if (!mapId) return;

      // Hanya boleh ada satu ide pusat per map.
      const inMap = nodes.filter((node) => node.mapId === mapId);
      if (parentId === null && inMap.some((node) => !node.parentId)) {
        say(t("toast.noRoot"));
        return;
      }

      const parent = parentId ? inMap.find((node) => node.id === parentId) : null;
      void (async () => {
        // Posisi awal: di sisi saudara terakhir, tidak menumpuk (lihat placeNewChild).
        const spot = placeNewChild(inMap, parentId);
        const created = await store.createNode({
          mapId,
          parentId,
          title: parent ? t("node.newBranch") : t("node.centralIdea"),
          color: parent?.color ?? colorFor(inMap.length),
          x: spot.x,
          y: spot.y,
        });
        const expandedParent = Boolean(parent && parent.isCollapsed);
        if (parent && expandedParent) {
          await store.updateNode(parent.id, { isCollapsed: false });
        }

        undoStack.current.push(async () => {
          await store.deleteNode(created.id);
          if (parent && expandedParent) await store.updateNode(parent.id, { isCollapsed: true });
          setActiveNodeId((current) => (current === created.id ? null : current));
          setNodes(await repo.listAllNodes());
        });

        const allNodes = await repo.listAllNodes();
        setNodes(allNodes);
        setActiveNodeId(created.id);
        say(t("toast.branch"));
      })();
    },
    [activeMapId, nodes, say, t],
  );

  const updateNode = useCallback(
    (id: string, patch: Partial<IdeaNode>) => {
      setNodes((current) =>
        current.map((node) => (node.id === id ? { ...node, ...patch, updatedAt: Date.now() } : node)),
      );
      void store.updateNode(id, patch);
    },
    [],
  );

  /** Mengembalikan posisi dan status terkunci kartu ke keadaan sebelumnya (untuk Ctrl+Z). */
  const restorePositions = useCallback(async (before: IdeaNode[]) => {
    const saved = new Map(before.map((node) => [node.id, node]));
    setNodes((current) =>
      current.map((node) => {
        const spot = saved.get(node.id);
        return spot ? { ...node, x: spot.x, y: spot.y, pinned: spot.pinned } : node;
      }),
    );
    for (const spot of before) {
      await store.savePositions([{ id: spot.id, x: spot.x, y: spot.y }], spot.pinned);
    }
  }, []);

  /** Pemicu susun otomatis: naik setiap kali kartu dijatuhkan. */
  const [dropTick, setDropTick] = useState(0);
  /** Waktu (ms) terakhir susun otomatis mengubah posisi. Dipakai kanvas untuk animasi tampilan. */
  const [tidyStamp, setTidyStamp] = useState(0);

  /** Menyimpan posisi kartu setelah ditarik. Satu kali tulis untuk semua kartu. */
  const pinNodes = useCallback(
    (positions: Array<{ id: string; x: number; y: number }>) => {
      setDropTick((tick) => tick + 1);
      const ids = new Set(positions.map((item) => item.id));
      const before = nodesRef.current.filter((node) => ids.has(node.id));
      undoStack.current.push(() => restorePositions(before));

      setNodes((current) =>
        current.map((node) => {
          const spot = positions.find((item) => item.id === node.id);
          return spot ? { ...node, x: spot.x, y: spot.y, pinned: true } : node;
        }),
      );
      void store.savePositions(positions);
    },
    [restorePositions],
  );

  /** Membatalkan tindakan kanvas terakhir. */
  const undo = useCallback(async () => {
    const step = undoStack.current.pop();
    if (!step) {
      say(t("toast.nothingToUndo"));
      return;
    }
    await step();
    say(t("toast.undone"));
  }, [say, t]);

  /* Pengukur kartu dari kanvas (ukuran yang benar-benar tampil). Tanpa kanvas, dipakai perkiraan. */
  const measurerRef = useRef<((id: string) => { w: number; h: number } | undefined) | null>(null);
  const registerMeasurer = useCallback((measure: (id: string) => { w: number; h: number } | undefined) => {
    measurerRef.current = measure;
  }, []);

  /* Pembaca state terbaru untuk pintasan dan pemicu otomatis, supaya tidak basi. */
  const activeMapIdRef = useRef<string | null>(null);
  activeMapIdRef.current = activeMapId;
  const activeNodeIdRef = useRef<string | null>(null);
  activeNodeIdRef.current = activeNodeId;

  /** Ukuran kartu: yang terukur di layar bila ada, kalau tidak perkiraan. */
  const sizeOfNode = useCallback(
    (node: IdeaNode) => measurerRef.current?.(node.id) ?? estimateCardSize(node),
    [],
  );

  /**
   * Menulis posisi kartu yang benar-benar berubah (lebih dari 0,5 px), sekali di akhir.
   * Mengembalikan false bila tidak ada yang bergeser.
   */
  const commitPositions = useCallback(
    (mapId: string, placed: Array<{ id: string; x: number; y: number }>, undoable: boolean) => {
      const before = new Map(nodesRef.current.filter((node) => node.mapId === mapId).map((node) => [node.id, node]));
      const changed = placed.filter((item) => {
        const node = before.get(item.id);
        return !!node && (Math.abs(node.x - item.x) > 0.5 || Math.abs(node.y - item.y) > 0.5);
      });
      if (changed.length === 0) return false;
      if (undoable) {
        const snapshot = changed.map((item) => before.get(item.id)!);
        undoStack.current.push(() => restorePositions(snapshot));
      }
      const moved = new Map(changed.map((item) => [item.id, item]));
      setNodes((current) =>
        current.map((node) => {
          const spot = moved.get(node.id);
          return spot ? { ...node, x: spot.x, y: spot.y, pinned: false } : node;
        }),
      );
      void store.savePositions(changed.map(({ id, x, y }) => ({ id, x, y })), false);
      return true;
    },
    [restorePositions],
  );

  /**
   * Rapikan. `anchorId` null = seluruh map. `silent` = dipanggil otomatis:
   * tanpa toast dan tanpa Ctrl+Z.
   */
  const tidyNow = useCallback(
    (silent: boolean, anchorId: string | null) => {
      const mapId = activeMapIdRef.current;
      if (!mapId) return;
      const inMap = nodesRef.current.filter((node) => node.mapId === mapId);
      const placed = tidyLayout(inMap, { sizeOf: sizeOfNode, anchorId });
      const changed = commitPositions(mapId, placed, !silent);
      if (!silent) say(t(changed ? "toast.tidied" : "toast.tidyNone"));
      else if (changed) setTidyStamp(Date.now());
    },
    [commitPositions, say, sizeOfNode, t],
  );

  const tidy = useCallback(() => tidyNow(false, null), [tidyNow]);

  const tidyBranch = useCallback(() => {
    const mapId = activeMapIdRef.current;
    const selected = activeNodeIdRef.current;
    if (!mapId || !selected) return;
    const inMap = nodesRef.current.filter((node) => node.mapId === mapId);
    // Hanya cabang yang punya anak yang bisa dirapikan; daun tidak punya subpohon.
    if (!inMap.some((node) => node.parentId === selected)) return;
    tidyNow(false, selected);
  }, [tidyNow]);

  const arrangeFrom = useCallback(
    (direction: Arrangement) => {
      const mapId = activeMapIdRef.current;
      if (!mapId) return;
      const inMap = nodesRef.current.filter((node) => node.mapId === mapId);
      const selected = activeNodeIdRef.current;
      const anchorId = selected && inMap.some((node) => node.id === selected) ? selected : null;
      const run = () => {
        const placed = computeLayout(inMap, { direction, anchorId, sizeOf: sizeOfNode });
        commitPositions(mapId, placed, true);
        say(t("toast.arranged"));
      };
      // Kartu yang pernah ditarik ikut berpindah; minta konfirmasi dulu.
      const scope = scopeOf(inMap, anchorId);
      if (scope.some((node) => node.pinned)) {
        askConfirm(t("confirm.arrangeTitle"), t("confirm.arrangePinned"), run, t("canvas.fromScratch"));
      } else {
        run();
      }
    },
    [askConfirm, commitPositions, say, sizeOfNode, t],
  );

  /* Susun otomatis: setelah perubahan struktur atau kartu dijatuhkan, dirapikan
     dengan jeda 150 ms. Tidak jalan saat map baru dibuka (itu bukan perubahan). */
  const autoMapRef = useRef<string | null>(null);
  // Dibaca lewat ref agar efek di bawah hanya berjalan saat pemicunya berubah.
  const tidyNowRef = useRef(tidyNow);
  tidyNowRef.current = tidyNow;
  const structureKey = useMemo(
    () =>
      activeNodes
        .map((node) => `${node.id}>${node.parentId ?? ""}${node.isCollapsed ? "c" : ""}`)
        .sort()
        .join("|"),
    [activeNodes],
  );
  useEffect(() => {
    if (autoMapRef.current !== activeMapId) {
      autoMapRef.current = activeMapId;
      return;
    }
    if (!autoArrange || !activeMapId) return;
    const id = window.setTimeout(() => tidyNowRef.current(true, null), 150);
    return () => window.clearTimeout(id);
  }, [autoArrange, activeMapId, structureKey, dropTick]);

  const deleteNode = useCallback(
    (id: string) => {
      const mapId = activeMapId;
      if (!mapId) return;
      const doomedIds = new Set([id, ...descendantIds(nodes, id)]);
      // Salinan cabang beserta tagnya, supaya bisa dipulihkan dengan id yang sama.
      const doomed = orderByDepth(
        nodes.filter((node) => doomedIds.has(node.id)),
        nodes,
      );
      const savedTags = doomed.map((node) => ({ id: node.id, names: tagsByNode[node.id] ?? [] }));
      undoStack.current.push(async () => {
        await store.restoreNodes(doomed);
        for (const saved of savedTags) {
          if (saved.names.length > 0) await store.setNodeTags(saved.id, saved.names);
        }
        setNodes(await repo.listAllNodes());
        await persistTags();
      });

      setNodes((current) => current.filter((node) => !doomedIds.has(node.id)));
      setActiveNodeId(null);
      void (async () => {
        await store.deleteNode(id); // ON DELETE CASCADE menghapus turunannya
        setNodes(await repo.listAllNodes());
        say(t("toast.deleted"));
      })();
    },
    [activeMapId, nodes, tagsByNode, persistTags, say, t],
  );

  /**
   * Memindahkan cabang. Mengembalikan false kalau ditolak, supaya pemanggilnya
   * bisa menampilkan alasan tanpa perlu melempar exception ke React.
   */
  const moveNode = useCallback(
    (id: string, parentId: string | null) => {
      const mapId = activeMapId;
      if (!mapId) return false;

      const inMap = nodes.filter((node) => node.mapId === mapId);
      const subject = inMap.find((node) => node.id === id);
      if (!subject) return false;
      if (id === parentId) {
        say(t("toast.cycle"));
        return false;
      }
      if (parentId && descendantIds(inMap, id).has(parentId)) {
        say(t("toast.cycle"));
        return false;
      }

      // Subpohon digeser utuh (hubungan antar-kartunya tidak berubah), dengan
      // cabang yang dipindah diletakkan di sisi induk barunya.
      const subtree = new Set([id, ...descendantIds(inMap, id)]);
      let moves: Array<{ id: string; x: number; y: number }> = [];
      if (parentId) {
        const others = inMap.filter((node) => !subtree.has(node.id));
        const spot = placeNewChild(others, parentId);
        const dx = spot.x - subject.x;
        const dy = spot.y - subject.y;
        moves = inMap
          .filter((node) => subtree.has(node.id))
          .map((node) => ({ id: node.id, x: node.x + dx, y: node.y + dy }));
      }
      void (async () => {
        await store.moveNode(id, parentId);
        if (parentId) await store.updateNode(parentId, { isCollapsed: false });
        if (moves.length > 0) await store.savePositions(moves, false);
        setNodes(await repo.listAllNodes());
      })();
      return true;
    },
    [activeMapId, nodes, say, t],
  );

  const reorderNode = useCallback(
    (id: string, direction: -1 | 1) => {
      const mapId = activeMapId;
      if (!mapId) return;
      const inMap = nodes.filter((node) => node.mapId === mapId);
      const subject = inMap.find((node) => node.id === id);
      if (!subject) return;

      const siblings = inMap
        .filter((node) => node.parentId === subject.parentId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const index = siblings.findIndex((node) => node.id === id);
      const swap = index + direction;
      if (swap < 0 || swap >= siblings.length) return;

      const other = siblings[swap];
      const a = subject.sortOrder;
      const b = other.sortOrder;
      setNodes((current) =>
        current.map((node) => {
          if (node.id === subject.id) return { ...node, sortOrder: b };
          if (node.id === other.id) return { ...node, sortOrder: a };
          return node;
        }),
      );
      void (async () => {
        await store.updateNode(subject.id, { sortOrder: b });
        await store.updateNode(other.id, { sortOrder: a });
        setNodes(await repo.listAllNodes());
      })();
    },
    [activeMapId, nodes],
  );

  const setNodeTags = useCallback(
    (id: string, names: string[]) => {
      const mapId = activeMapId;
      if (!mapId) return;
      setTagsByNode((current) => ({ ...current, [id]: names }));
      void store.setNodeTags(id, names).then(() => persistTags());
    },
    [activeMapId, persistTags],
  );

  /* ── Pencarian ──────────────────────────────────────────────────────── */
  const search = useCallback(
    (query: string): SearchHit[] => {
      const needle = query.trim().toLowerCase();
      const out: SearchHit[] = [];

      for (const map of maps) {
        for (const node of nodes.filter((item) => item.mapId === map.id)) {
          const inTitle = node.title.toLowerCase().includes(needle);
          const plain = stripHtml(node.body);
          const inBody = plain.toLowerCase().includes(needle);
          const inTag = (tagsByNode[node.id] ?? []).some((tag) =>
            tag.toLowerCase().includes(needle),
          );
          if (!needle || inTitle || inBody || inTag) {
            out.push({
              mapId: map.id,
              mapTitle: map.title,
              nodeId: node.id,
              nodeTitle: node.title || t("node.untitled"),
              snippet: inTag && !inTitle && !inBody ? "Tag" : plain.slice(0, 160),
              matchedIn: inTag && !inTitle && !inBody ? "tag" : inTitle ? "title" : "body",
            });
          }
        }
      }
      return out.slice(0, 40);
    },
    [maps, nodes, tagsByNode],
  );

  const openHit = useCallback(
    (hit: SearchHit) => {
      undoStack.current = [];
      void store.markOpened(hit.mapId);
      setMaps((current) =>
        current.map((map) => (map.id === hit.mapId ? { ...map, lastOpenedAt: Date.now() } : map)),
      );
      setFilter("all");
      setFolderId(null);
      setActiveMapId(hit.mapId);
      setActiveNodeId(hit.nodeId);
      seedIfNeeded(hit.mapId);
      setScreen("workspace");
    },
    [seedIfNeeded],
  );

  const value: WorkspaceValue = {
    ready,
    error,
    reload: load,
    maps,
    nodes,
    folders,
    tagsOf,
    screen,
    goLibrary,
    goSettings,
    openMap,
    activeMap,
    activeNodes,
    activeNode,
    activeNodeId,
    selectNode,
    filter,
    setFilter,
    folderId,
    setFolderId,
    libQuery,
    setLibQuery,
    iconSize,
    setIconSize,
    freshMapId,
    clearFreshMap: () => setFreshMapId(null),
    createMap,
    renameMap,
    saveState,
    deleteMap,
    duplicateMap,
    toggleFavorite,
    moveMapToFolder,
    createFolder,
    renameFolder,
    deleteFolder,
    createNode,
    updateNode,
    deleteNode,
    moveNode,
    reorderNode,
    setNodeTags,
    pinNodes,
    tidy,
    tidyBranch,
    tidyStamp,
    arrangeFrom,
    registerMeasurer,
    autoArrange,
    setAutoArrange,
    undo,
    search,
    openHit,
    dialog,
    closeDialog,
    askConfirm,
    askPrompt,
    askChoose,
    toast,
    say,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
