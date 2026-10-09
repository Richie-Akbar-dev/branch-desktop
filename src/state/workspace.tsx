/**
 * Sumber kebenaran tunggal untuk seluruh aplikasi.
 *
 * Pola yang dipakai: seluruh data dimuat sekali di awal, lalu setiap perubahan
 * langsung mengubah keadaan di memori DAN menuliskannya ke SQLite. Untuk aplikasi
 * satu orang di satu laptop, cara ini jauh lebih sederhana daripada memuat per
 * halaman — dan menghilangkan seluruh kelas bug "data belum termuat".
 *
 * Dua mekanisme pengaman tambahan:
 *   1. `track()` membungkus SEMUA penulisan ke database. Kalau ada yang gagal,
 *      pengguna diberi tahu (toast + status simpan) — tidak ada lagi kegagalan
 *      yang ditelan diam-diam.
 *   2. Setiap penghapusan (map, cabang, folder) menyimpan snapshot data yang
 *      dihapus ke tumpukan undo, jadi Ctrl+Z bisa mengembalikannya.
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
import { applyLayout, descendantIds } from "@/data/layout";
import { colorFor, repo } from "@/data/repo";
import { toPlainText } from "@/lib/richText";

import type {
  Folder,
  IdeaMap,
  IdeaNode,
  SearchHit,
  SortMode,
} from "@/data/types";

export type Screen = "library" | "workspace" | "settings";

export type DialogRequest =
  | { kind: "prompt"; title: string; value: string; onOk: (value: string) => void }
  | {
      kind: "choose";
      title: string;
      options: Array<{ id: string; label: string; color: string }>;
      onOk: (id: string) => void;
    };

/** Status penulisan ke database — ditampilkan sebagai indikator di kanvas. */
export type SaveState = "idle" | "saving" | "saved" | "error";

/** Satu langkah undo: snapshot data SEBELUM dihapus. */
type UndoEntry =
  | { kind: "map"; map: IdeaMap; nodes: IdeaNode[]; tags: Record<string, string[]> }
  | { kind: "nodes"; mapId: string; nodes: IdeaNode[]; tags: Record<string, string[]> }
  | { kind: "folder"; folder: Folder; memberMapIds: string[] };

const UNDO_LIMIT = 50;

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
  selectNode: (id: string) => void;

  /* ── Keadaan dasbor ───────────────────────────────────────────────── */
  folderId: string | null;
  setFolderId: (id: string | null) => void;
  libQuery: string;
  setLibQuery: (q: string) => void;
  sort: SortMode;
  setSort: (sort: SortMode) => void;

  /* ── Map ──────────────────────────────────────────────────────────── */
  /** Mengembalikan id map baru supaya dasbor bisa langsung membuka mode
      ganti nama — atau null kalau penyimpanannya gagal. */
  createMap: (folderId?: string | null) => Promise<string | null>;
  renameMap: (id: string, title: string) => void;
  deleteMap: (id: string) => void;
  duplicateMap: (id: string) => void;
  togglePin: (id: string) => void;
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

  /* ── Pencarian ────────────────────────────────────────────────────── */
  search: (query: string) => SearchHit[];
  openHit: (hit: SearchHit) => void;

  /* ── Dialog dan pesan ─────────────────────────────────────────────── */
  dialog: DialogRequest | null;
  closeDialog: () => void;
  askPrompt: (title: string, value: string, onOk: (value: string) => void) => void;
  askChoose: (
    title: string,
    options: Array<{ id: string; label: string; color: string }>,
    onOk: (id: string) => void,
  ) => void;

  toast: string | null;
  say: (message: string) => void;

  /* ── Status penyimpanan & undo ────────────────────────────────────── */
  saveState: SaveState;
  lastSavedAt: number | null;
  /** Dipanggil Ctrl+S: menandai semuanya tersimpan dan memberi tahu pengguna. */
  noteSaved: () => void;
  undo: () => void;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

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

  const [folderId, setFolderId] = useState<string | null>(null);
  const [libQuery, setLibQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("name");

  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const pendingWrites = useRef(0);

  const undoStack = useRef<UndoEntry[]>([]);

  const say = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  /* ── Penulisan database yang terpantau ─────────────────────────────────
     Semua penulisan lewat sini. Keberhasilan memperbarui indikator simpan;
     kegagalan diberi tahu ke pengguna, bukan ditelan diam-diam. */
  const track = useCallback(
    <T,>(job: Promise<T>): Promise<T | undefined> => {
      pendingWrites.current += 1;
      setSaveState("saving");
      return job.then(
        (value) => {
          pendingWrites.current = Math.max(0, pendingWrites.current - 1);
          if (pendingWrites.current === 0) {
            setSaveState("saved");
            setLastSavedAt(Date.now());
          }
          return value;
        },
        (cause) => {
          pendingWrites.current = Math.max(0, pendingWrites.current - 1);
          setSaveState("error");
          console.error("branch: gagal menyimpan ke database", cause);
          say(t("toast.saveError"));
          return undefined;
        },
      );
    },
    [say, t],
  );

  /* ── Penyiapan awal ─────────────────────────────────────────────────── */
  /** Muat seluruh isi database ke memori. Dipanggil sekali di awal. */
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

  /* ── Navigasi ───────────────────────────────────────────────────────── */
  const goLibrary = useCallback(() => {
    setScreen("library");
    setActiveNodeId(null);
  }, []);

  const goSettings = useCallback(() => setScreen("settings"), []);

  const openMap = useCallback(
    (id: string) => {
      setActiveMapId(id);
      setActiveNodeId(null);
      setScreen("workspace");
      // Tata letak dihitung sekali di sini; kartu yang sudah ditarik tidak tersentuh.
      setNodes((current) => applyToNodes(current, id));
    },
    [],
  );

  /**
   * Menghitung tata letak satu map dan mengembalikan daftar cabang yang baru.
   * Cabang yang sudah ditarik pengguna (pinned) dilewati, jadi posisinya tidak
   * pernah dikembalikan oleh tata letak otomatis.
   */
  function applyToNodes(all: IdeaNode[], mapId: string): IdeaNode[] {
    const inMap = all.filter((node) => node.mapId === mapId);
    const positions = applyLayout(inMap, false);
    const byId = new Map(positions.map((item) => [item.id, item]));
    return all.map((node) => {
      const spot = byId.get(node.id);
      return spot ? { ...node, x: spot.x, y: spot.y } : node;
    });
  }

  const selectNode = useCallback((id: string) => setActiveNodeId(id), []);

  /* ── Dialog ─────────────────────────────────────────────────────────── */
  const closeDialog = useCallback(() => setDialog(null), []);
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

  /* ── Undo (Ctrl+Z) ──────────────────────────────────────────────────── */
  const pushUndo = useCallback((entry: UndoEntry) => {
    undoStack.current.push(entry);
    if (undoStack.current.length > UNDO_LIMIT) undoStack.current.shift();
  }, []);

  /** Kumpulkan nama tag per cabang — dipakai sebagai snapshot sebelum hapus. */
  const snapshotTags = useCallback(
    (nodeList: IdeaNode[]): Record<string, string[]> => {
      const out: Record<string, string[]> = {};
      for (const node of nodeList) {
        const names = tagsByNode[node.id];
        if (names && names.length > 0) out[node.id] = [...names];
      }
      return out;
    },
    [tagsByNode],
  );

  const undo = useCallback(() => {
    const entry = undoStack.current.pop();
    if (!entry) {
      say(t("toast.nothingUndo"));
      return;
    }

    void (async () => {
      if (entry.kind === "map") {
        const restored = await track(repo.restoreMap(entry.map, entry.nodes));
        if (restored === undefined) return;
        for (const [nodeId, names] of Object.entries(entry.tags)) {
          await track(repo.setNodeTags(nodeId, names));
        }
      } else if (entry.kind === "nodes") {
        const restored = await track(repo.restoreNodes(entry.nodes));
        if (restored === undefined) return;
        for (const [nodeId, names] of Object.entries(entry.tags)) {
          await track(repo.setNodeTags(nodeId, names));
        }
      } else {
        const restored = await track(repo.restoreFolder(entry.folder));
        if (restored === undefined) return;
        for (const mapId of entry.memberMapIds) {
          await track(repo.updateMap(mapId, { folderId: entry.folder.id }));
        }
      }

      // Muat ulang dari database supaya UI pasti sama dengan isi sebenarnya.
      const [freshMaps, freshNodes, freshFolders, freshTags] = await Promise.all([
        repo.listAllMaps(),
        repo.listAllNodes(),
        repo.listFolders(),
        repo.tagMapAll(),
      ]);
      setMaps(freshMaps);
      setNodes(freshNodes);
      setFolders(freshFolders);
      setTagsByNode(freshTags);
      say(t("toast.undone"));
    })();
  }, [say, t, track]);

  /* ── Map ────────────────────────────────────────────────────────────── */
  const createMap = useCallback(
    async (into: string | null = null): Promise<string | null> => {
      const map = await track(
        repo.createMap({
          title: t("map.untitled"),
          folderId: into,
          color: colorFor(maps.length),
        }),
      );
      if (!map) return null;

      await track(
        repo.createNode({
          mapId: map.id,
          parentId: null,
          title: t("node.centralIdea"),
          color: map.color ?? colorFor(maps.length),
        }),
      );

      const [fresh, allNodes] = await Promise.all([repo.listAllMaps(), repo.listAllNodes()]);
      setMaps(fresh);
      setNodes(allNodes);
      say(t("toast.newMap"));
      return map.id;
    },
    [maps.length, say, t, track],
  );

  const patchMap = useCallback(
    (id: string, patch: Partial<IdeaMap>) => {
      setMaps((current) =>
        current.map((map) => (map.id === id ? { ...map, ...patch, updatedAt: Date.now() } : map)),
      );
      void track(repo.updateMap(id, patch).then(() => repo.listAllMaps()).then(setMaps));
    },
    [track],
  );

  /** Judul disimpan apa adanya; tampilan yang menampilkan teks pengganti
      saat judul kosong. Jangan memaksa teks default di sini — pengguna harus
      bisa mengosongkan kotak judul saat sedang mengetik ulang. */
  const renameMap = useCallback(
    (id: string, title: string) => patchMap(id, { title }),
    [patchMap],
  );

  const togglePin = useCallback(
    (id: string) => {
      const map = maps.find((item) => item.id === id);
      if (!map) return;
      patchMap(id, { isPinned: !map.isPinned });
      say(map.isPinned ? t("toast.unpinned") : t("toast.pinned"));
    },
    [maps, patchMap, say, t],
  );

  const moveMapToFolder = useCallback(
    (id: string, into: string | null) => {
      patchMap(id, { folderId: into });
      // Tujuannya disebutkan supaya jelas pindah ke mana.
      const where = into
        ? (folders.find((folder) => folder.id === into)?.name ?? t("nav.allMaps"))
        : t("nav.allMaps");
      say(`${t("toast.moved")} → ${where}`);
    },
    [folders, patchMap, say, t],
  );

  const deleteMap = useCallback(
    (id: string) => {
      const map = maps.find((item) => item.id === id);
      if (!map) return;

      const mapNodes = nodes.filter((node) => node.mapId === id);
      pushUndo({ kind: "map", map, nodes: mapNodes, tags: snapshotTags(mapNodes) });

      setMaps((current) => current.filter((item) => item.id !== id));
      setNodes((current) => current.filter((node) => node.mapId !== id));
      if (activeMapId === id) {
        setActiveMapId(null);
        setScreen("library");
      }
      void track(repo.deleteMap(id));
      say(t("toast.mapDeleted"));
    },
    [maps, nodes, snapshotTags, pushUndo, activeMapId, say, t, track],
  );

  const duplicateMap = useCallback(
    (id: string) => {
      void (async () => {
        const copy = await track(repo.duplicateMap(id, t("map.copySuffix")));
        if (!copy) return;
        const [fresh, allNodes] = await Promise.all([repo.listAllMaps(), repo.listAllNodes()]);
        setMaps(fresh);
        setNodes(allNodes);
        say(t("toast.duplicated"));
      })();
    },
    [say, t, track],
  );

  /* ── Folder ─────────────────────────────────────────────────────────── */
  const createFolder = useCallback(
    (parentId: string | null = null) => {
      askPrompt(t("lib.folderName"), "", (value) => {
        const clean = value.trim();
        if (!clean) return;
        void (async () => {
          const created = await track(
            repo.createFolder({ name: clean, parentId, color: colorFor(folders.length) }),
          );
          if (!created) return;
          setFolders(await repo.listFolders());
          say(t("toast.folderNew"));
        })();
      });
    },
    [askPrompt, folders.length, say, t, track],
  );

  const renameFolder = useCallback(
    (id: string, name: string) => {
      setFolders((current) =>
        current.map((folder) => (folder.id === id ? { ...folder, name } : folder)),
      );
      void track(repo.updateFolder(id, { name }));
      say(t("toast.renamed"));
    },
    [say, t, track],
  );

  const deleteFolder = useCallback(
    (id: string) => {
      const folder = folders.find((item) => item.id === id);
      if (!folder) return;

      // Map di dalamnya pindah ke induk folder (atau akar) — catat supaya undo
      // bisa mengembalikan mereka ke folder ini.
      const memberMapIds = maps.filter((map) => map.folderId === id).map((map) => map.id);
      pushUndo({ kind: "folder", folder, memberMapIds });

      setMaps((current) =>
        current.map((map) =>
          map.folderId === id ? { ...map, folderId: folder.parentId ?? null } : map,
        ),
      );
      setFolders((current) => current.filter((item) => item.id !== id));
      setFolderId((current) => (current === id ? folder.parentId ?? null : current));
      void track(repo.deleteFolder(id));
      say(t("toast.folderDeleted"));
    },
    [folders, maps, pushUndo, say, t, track],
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
        const created = await track(
          repo.createNode({
            mapId,
            parentId,
            title: parent ? t("node.newBranch") : t("node.centralIdea"),
            color: parent?.color ?? colorFor(inMap.length),
          }),
        );
        if (!created) return;
        if (parent && parent.isCollapsed) {
          await track(repo.updateNode(parent.id, { isCollapsed: false }));
        }
        const allNodes = await repo.listAllNodes();
        setNodes(parent ? applyToNodes(allNodes, mapId) : allNodes);
        setActiveNodeId(created.id);
        say(t("toast.branch"));
      })();
    },
    [activeMapId, nodes, say, t, track],
  );

  const updateNode = useCallback(
    (id: string, patch: Partial<IdeaNode>) => {
      setNodes((current) =>
        current.map((node) => (node.id === id ? { ...node, ...patch, updatedAt: Date.now() } : node)),
      );
      void track(repo.updateNode(id, patch));
    },
    [track],
  );

  /** Menyimpan posisi kartu setelah ditarik. Satu kali tulis untuk semua kartu. */
  const pinNodes = useCallback(
    (positions: Array<{ id: string; x: number; y: number }>) => {
      setNodes((current) =>
        current.map((node) => {
          const spot = positions.find((item) => item.id === node.id);
          return spot ? { ...node, x: spot.x, y: spot.y, pinned: true } : node;
        }),
      );
      void track(repo.savePositions(positions));
    },
    [track],
  );

  const deleteNode = useCallback(
    (id: string) => {
      const mapId = activeMapId;
      if (!mapId) return;

      const doomed = new Set([id, ...descendantIds(nodes, id)]);
      const doomedNodes = nodes.filter((node) => doomed.has(node.id));
      pushUndo({ kind: "nodes", mapId, nodes: doomedNodes, tags: snapshotTags(doomedNodes) });

      setNodes((current) => current.filter((node) => !doomed.has(node.id)));
      setActiveNodeId(null);
      void track(repo.deleteNode(id)); // ON DELETE CASCADE menghapus turunannya
      say(t("toast.deleted"));
    },
    [activeMapId, nodes, snapshotTags, pushUndo, say, t, track],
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

      void (async () => {
        const moved = await track(repo.moveNode(id, parentId));
        if (moved === undefined) return;
        if (parentId) await track(repo.updateNode(parentId, { isCollapsed: false }));
        setNodes(applyToNodes(await repo.listAllNodes(), mapId));
      })();
      return true;
    },
    [activeMapId, nodes, say, t, track],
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
      void track(
        (async () => {
          await repo.updateNode(subject.id, { sortOrder: b });
          await repo.updateNode(other.id, { sortOrder: a });
        })(),
      );
    },
    [activeMapId, nodes, track],
  );

  const setNodeTags = useCallback(
    (id: string, names: string[]) => {
      const mapId = activeMapId;
      if (!mapId) return;
      setTagsByNode((current) => ({ ...current, [id]: names }));
      void track(repo.setNodeTags(id, names).then(() => repo.tagMapForMap(mapId)).then(setTagsByNode));
    },
    [activeMapId, track],
  );

  /* ── Pencarian ──────────────────────────────────────────────────────── */
  const search = useCallback(
    (query: string): SearchHit[] => {
      const needle = query.trim().toLowerCase();
      if (!needle) return [];
      const out: SearchHit[] = [];

      for (const map of maps) {
        for (const node of nodes.filter((item) => item.mapId === map.id)) {
          const inTitle = node.title.toLowerCase().includes(needle);
          const plain = toPlainText(node.body);
          const inBody = plain.toLowerCase().includes(needle);
          const inTag = (tagsByNode[node.id] ?? []).some((tag) =>
            tag.toLowerCase().includes(needle),
          );
          if (inTitle || inBody || inTag) {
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
    [maps, nodes, tagsByNode, t],
  );

  const openHit = useCallback((hit: SearchHit) => {
    setActiveMapId(hit.mapId);
    setActiveNodeId(hit.nodeId);
    setNodes((current) => applyToNodes(current, hit.mapId));
    setScreen("workspace");
  }, []);

  /* ── Status penyimpanan ─────────────────────────────────────────────── */
  const noteSaved = useCallback(() => {
    setSaveState("saved");
    setLastSavedAt(Date.now());
    say(t("toast.allSaved"));
  }, [say, t]);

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
    folderId,
    setFolderId,
    libQuery,
    setLibQuery,
    sort,
    setSort,
    createMap,
    renameMap,
    deleteMap,
    duplicateMap,
    togglePin,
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
    search,
    openHit,
    dialog,
    closeDialog,
    askPrompt,
    askChoose,
    toast,
    say,
    saveState,
    lastSavedAt,
    noteSaved,
    undo,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
