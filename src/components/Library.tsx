import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  IconArrow,
  IconGrid,
  IconMore,
  IconPlus,
  IconSearch,
  IconSliders,
  IconStar,
} from "@/components/Icons";
import { useI18n, type Lang } from "@/i18n";
import { useWorkspace } from "@/state/workspace";
import type { IdeaMap, IdeaNode } from "@/data/types";

/** Warna cadangan untuk map yang belum punya warna (kolom `color` bisa null). */
const FALLBACK_COLOR = "#5c605c";
/** Penanda seret untuk tab "Semua" (bukan id folder sungguhan). */
const ALL_TARGET = "__all__";

/** Tanggal ringkas untuk kartu: "Hari ini 09:30", "Kemarin 14:05", atau "3 Mei". */
function formatDate(ts: number, lang: Lang, today: string, yesterday: string): string {
  const date = new Date(ts);
  const now = new Date();
  const locale = lang === "en" ? "en-US" : "id-ID";
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  if (date.toDateString() === now.toDateString()) return `${today} ${time}`;
  if (date.toDateString() === yesterdayDate.toDateString()) return `${yesterday} ${time}`;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(date);
}

/**
 * Dasbor: rail ikon di kiri, pencarian dan "+ Peta Baru" di atas, lalu tab folder,
 * kartu "Lanjutkan", dan kisi kartu map.
 *
 * "Semua" menampilkan SEMUA map dari semua folder. Tab folder hanya isi folder itu.
 * Favorit menembus semua folder. Urutan selalu dari yang paling baru dibuka.
 */
export function Library() {
  const ws = useWorkspace();
  const { t, tf, lang } = useI18n();

  const crossFolder = ws.filter !== "all";
  const isAllView = ws.folderId === null && !crossFolder;

  /* Bilah folder hanya menampilkan folder tingkat atas. Sub-folder dibuka dari induknya. */
  const topFolders = useMemo(() => ws.folders.filter((folder) => !folder.parentId), [ws.folders]);

  /* Cabang dikelompokkan per map sekali saja. Dipakai untuk jumlah dan thumbnail. */
  const nodesByMap = useMemo(() => {
    const groups = new Map<string, IdeaNode[]>();
    for (const node of ws.nodes) {
      const list = groups.get(node.mapId);
      if (list) list.push(node);
      else groups.set(node.mapId, [node]);
    }
    return groups;
  }, [ws.nodes]);

  const maps = useMemo(() => {
    const base = ws.maps.filter((map) =>
      crossFolder || ws.folderId === null ? true : map.folderId === ws.folderId,
    );
    const filtered = base.filter((map) => (ws.filter === "favorites" ? map.isFavorite : true));
    const query = ws.libQuery.trim().toLowerCase();
    const searched = query
      ? filtered.filter((map) => `${map.title} ${map.summary}`.toLowerCase().includes(query))
      : filtered;
    // Selalu dari yang paling baru dibuka.
    return [...searched].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
  }, [ws.maps, ws.folderId, ws.filter, ws.libQuery, crossFolder]);

  /* Kartu "Lanjutkan": map dengan updatedAt terbaru. Hanya di tampilan Semua tanpa pencarian. */
  const featured = useMemo<IdeaMap | null>(() => {
    if (!isAllView || ws.libQuery.trim()) return null;
    let best: IdeaMap | null = null;
    for (const map of ws.maps) if (!best || map.updatedAt > best.updatedAt) best = map;
    return best;
  }, [ws.maps, isAllView, ws.libQuery]);

  const gridMaps = featured ? maps.filter((map) => map.id !== featured.id) : maps;

  const [menu, setMenu] = useState<{
    kind: "folder" | "map";
    id: string;
    x: number;
    y: number;
  } | null>(null);

  /* Umpan balik saat map ditarik: kartu yang ditarik memudar, wadah di bawah
     kursor diberi tanda. */
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest("#itemMenu")) setMenu(null);
    };
    const closeOnResize = () => setMenu(null);
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", closeOnResize);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("resize", closeOnResize);
    };
  }, [menu]);

  /* Ctrl+N membuat map baru. Hanya aktif di dasbor. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== "n" || ws.dialog) return;
      event.preventDefault();
      ws.createMap(ws.folderId);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ws]);

  function openFolderTab(id: string | null) {
    ws.setFilter("all");
    ws.setFolderId(id);
    ws.setLibQuery("");
  }

  /** Melepas map ke sebuah wadah: folder, "Semua" (null), atau map lain. */
  function dropOn(target: string | null) {
    return (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const mapId = event.dataTransfer.getData("text/plain") || draggingId;
      setDropTarget(null);
      setDraggingId(null);
      if (!mapId) return;
      ws.moveMapToFolder(mapId, target);
    };
  }

  /** Menandai wadah yang sedang dilewati tarikan. */
  function hoverOn(target: string) {
    return (event: React.DragEvent) => {
      if (!draggingId) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (dropTarget !== target) setDropTarget(target);
    };
  }

  function leaveOn(target: string) {
    return () => setDropTarget((current) => (current === target ? null : current));
  }

  const title = crossFolder
    ? t("nav.favorites")
    : ws.folderId
      ? (ws.folders.find((folder) => folder.id === ws.folderId)?.name ?? t("folder.all"))
      : t("folder.all");

  const featuredCount = featured ? (nodesByMap.get(featured.id)?.length ?? 0) : 0;

  return (
    <div className="library">
      <nav className="rail" aria-label={t("nav.main")}>
        <div className="rail-logo" aria-hidden="true">b</div>
        <button
          className={"rail-btn" + (ws.filter === "all" && ws.folderId === null ? " on" : "")}
          title={t("folder.all")}
          aria-label={t("folder.all")}
          onClick={() => openFolderTab(null)}
        >
          <IconGrid />
        </button>
        <button
          className={"rail-btn" + (ws.filter === "favorites" ? " on" : "")}
          title={t("nav.favorites")}
          aria-label={t("nav.favorites")}
          onClick={() => ws.setFilter("favorites")}
        >
          <IconStar />
        </button>
        <button
          className="rail-btn rail-bottom"
          title={t("nav.settings")}
          aria-label={t("nav.settings")}
          onClick={ws.goSettings}
        >
          <IconSliders />
        </button>
      </nav>

      <div className="lib-main">
        <header className="lib-bar">
          <label className="pill lib-search">
            <IconSearch />
            <input
              placeholder={t("lib.searchPlaceholder")}
              aria-label={t("lib.searchPlaceholder")}
              value={ws.libQuery}
              onChange={(event) => ws.setLibQuery(event.target.value)}
            />
          </label>
          <button className="pill primary" onClick={() => ws.createMap(ws.folderId)}>
            <IconPlus />
            <span>{t("nav.newMap")}</span>
          </button>
        </header>

        <div className="lib-head">
          <h1 className="lib-title">{title}</h1>
          <p className="lib-status">{tf("lib.status", { f: ws.folders.length, m: ws.maps.length })}</p>
        </div>

        <div className="folder-tabs" role="tablist" aria-label={t("lib.folders")}>
          <button
            role="tab"
            aria-selected={isAllView}
            className={"pill tab" + (isAllView ? " active" : "") + (dropTarget === ALL_TARGET ? " drop" : "")}
            onClick={() => openFolderTab(null)}
            onDragOver={hoverOn(ALL_TARGET)}
            onDragLeave={leaveOn(ALL_TARGET)}
            onDrop={dropOn(null)}
          >
            {t("folder.all")}
            <span className="count">{ws.maps.length}</span>
          </button>
          {topFolders.map((folder) => {
            const active = !crossFolder && ws.folderId === folder.id;
            return (
              <button
                key={folder.id}
                role="tab"
                aria-selected={active}
                className={"pill tab" + (active ? " active" : "") + (dropTarget === folder.id ? " drop" : "")}
                onClick={() => openFolderTab(folder.id)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setMenu({ kind: "folder", id: folder.id, x: event.clientX, y: event.clientY });
                }}
                onDragOver={hoverOn(folder.id)}
                onDragLeave={leaveOn(folder.id)}
                onDrop={dropOn(folder.id)}
              >
                <span className="dot" style={{ background: folder.color }} aria-hidden="true" />
                {folder.name}
                <span className="count">{ws.maps.filter((map) => map.folderId === folder.id).length}</span>
              </button>
            );
          })}
        </div>

        {featured && (
          <section
            className="feature"
            role="button"
            tabIndex={0}
            onClick={() => ws.openMap(featured.id)}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                ws.openMap(featured.id);
              }
            }}
          >
            <div className="feature-body">
              <span className="feature-label">{t("lib.continue")}</span>
              <h2 className="feature-title">{featured.title}</h2>
              <p className="feature-meta">
                {tf("lib.mapMeta", { n: featuredCount })} · {formatDate(featured.updatedAt, lang, t("lib.today"), t("lib.yesterday"))}
              </p>
            </div>
            <span className="feature-go" aria-hidden="true">
              <IconArrow />
            </span>
          </section>
        )}

        {gridMaps.length === 0 && !featured ? (
          <p className="empty lib-empty">{t("lib.empty")}</p>
        ) : (
          gridMaps.length > 0 && (
            <div className="grid">
              {gridMaps.map((map) => (
                <MapCard
                  key={map.id}
                  map={map}
                  nodes={nodesByMap.get(map.id) ?? []}
                  showFolder={crossFolder || isAllView}
                  folderName={
                    map.folderId ? (ws.folders.find((folder) => folder.id === map.folderId)?.name ?? null) : null
                  }
                  renaming={ws.freshMapId === map.id}
                  onRename={(value) => {
                    ws.clearFreshMap();
                    if (value !== null) ws.renameMap(map.id, value);
                  }}
                  dragging={draggingId === map.id}
                  drop={dropTarget === map.id}
                  onDragStart={() => setDraggingId(map.id)}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDropTarget(null);
                  }}
                  onDragOver={hoverOn(map.id)}
                  onDragLeave={leaveOn(map.id)}
                  onDrop={dropOn(map.folderId ?? null)}
                  onOpen={() => ws.openMap(map.id)}
                  onMenu={(x, y) => setMenu({ kind: "map", id: map.id, x, y })}
                />
              ))}
            </div>
          )
        )}
      </div>

      {menu && <ItemMenu menu={menu} close={() => setMenu(null)} />}
    </div>
  );
}

/** Kolom nama kartu baru. Enter atau klik di luar menyimpan, Esc membiarkan nama default. */
function RenameField({ initial, onDone }: { initial: string; onDone: (title: string | null) => void }) {
  const ref = useRef<HTMLInputElement | null>(null);
  const finished = useRef(false);
  const [text, setText] = useState(initial);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  // Enter, Esc, dan blur bisa terjadi berurutan; hanya yang pertama yang dihitung.
  const finish = (value: string | null) => {
    if (finished.current) return;
    finished.current = true;
    onDone(value);
  };

  return (
    <input
      ref={ref}
      className="nm-edit"
      value={text}
      onChange={(event) => setText(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(text);
        else if (event.key === "Escape") finish(null);
      }}
      onBlur={() => finish(text)}
    />
  );
}

/** Thumbnail: menggambar struktur cabang map itu sendiri (ide pusat, cabang tingkat 1, anaknya). */
function Thumbnail({ nodes, color }: { nodes: IdeaNode[]; color: string }) {
  const W = 160;
  const H = 90;
  const root = nodes.find((node) => !node.parentId);
  if (!root) {
    return (
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <circle cx={W / 2} cy={H / 2} r={6} fill={color} />
      </svg>
    );
  }
  const kids = nodes.filter((node) => node.parentId === root.id).slice(0, 6);
  const rootX = 26;
  const kidX = 84;
  const grandX = 130;
  const kidY = (index: number) => (H * (index + 1)) / (kids.length + 1);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {kids.map((kid, index) => {
        const y = kidY(index);
        const grands = nodes.filter((node) => node.parentId === kid.id).slice(0, 3);
        return (
          <g key={kid.id}>
            <path
              d={`M${rootX} ${H / 2} C${(rootX + kidX) / 2} ${H / 2}, ${(rootX + kidX) / 2} ${y}, ${kidX} ${y}`}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinecap="round"
              opacity={0.55}
            />
            {grands.map((grand, gi) => {
              const gy = y + (gi - (grands.length - 1) / 2) * 12;
              return (
                <g key={grand.id}>
                  <line x1={kidX} y1={y} x2={grandX} y2={gy} stroke={color} strokeWidth={1.5} opacity={0.4} />
                  <circle cx={grandX} cy={gy} r={2.6} fill={grand.color ?? color} />
                </g>
              );
            })}
            <circle cx={kidX} cy={y} r={5} fill={kid.color ?? color} />
          </g>
        );
      })}
      <circle cx={rootX} cy={H / 2} r={7} fill={root.color ?? color} />
    </svg>
  );
}

function MapCard({
  map,
  nodes,
  showFolder,
  folderName,
  dragging,
  drop,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onOpen,
  onMenu,
  renaming,
  onRename,
}: {
  map: IdeaMap;
  nodes: IdeaNode[];
  showFolder: boolean;
  folderName: string | null;
  dragging: boolean;
  drop: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDragOver: (event: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (event: React.DragEvent) => void;
  onOpen: () => void;
  onMenu: (x: number, y: number) => void;
  renaming: boolean;
  onRename: (title: string | null) => void;
}) {
  const { t, tf, lang } = useI18n();
  const color = map.color ?? FALLBACK_COLOR;
  const branchCount = nodes.length;

  return (
    <div
      className={"item map-card" + (dragging ? " dragging" : "") + (drop ? " drop" : "")}
      role="button"
      tabIndex={0}
      title={map.title}
      style={{ "--c": color } as CSSProperties}
      draggable={!renaming}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", map.id);
        event.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={(event) => {
        if (event.dataTransfer.getData("text/plain") === map.id) return;
        onDrop(event);
      }}
      onClick={onOpen}
      onKeyDown={(event) => {
        // Hanya bila fokus ada di kartu itu sendiri, supaya tombol ⋯ di dalamnya tidak ikut.
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event.clientX, event.clientY);
      }}
    >
      <div className="thumb">
        <Thumbnail nodes={nodes} color={color} />
      </div>

      <div className="card-body">
        {renaming ? (
          <RenameField initial={map.title} onDone={onRename} />
        ) : (
          <h3 className="nm">{map.title}</h3>
        )}
        <p className="summary">{map.summary || tf("lib.mapMeta", { n: branchCount })}</p>

        <div className="card-bot">
          <span className="pill sm">{tf("lib.mapMeta", { n: branchCount })}</span>
          <span className="pill sm">{formatDate(map.updatedAt, lang, t("lib.today"), t("lib.yesterday"))}</span>
          {map.isFavorite && (
            <span className="pill sm star" aria-label={t("head.favorited")}>
              <IconStar />
            </span>
          )}
          {showFolder && folderName && <span className="pill sm">{folderName}</span>}
        </div>
      </div>

      <button
        className="dots"
        title={t("menu.more")}
        aria-label={t("menu.more")}
        onClick={(event) => {
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          onMenu(rect.left, rect.bottom);
        }}
      >
        <IconMore />
      </button>
    </div>
  );
}

function ItemMenu({
  menu,
  close,
}: {
  menu: { kind: "folder" | "map"; id: string; x: number; y: number };
  close: () => void;
}) {
  const ws = useWorkspace();
  const { t, tf } = useI18n();

  const map = menu.kind === "map" ? ws.maps.find((item) => item.id === menu.id) : null;
  const folder = menu.kind === "folder" ? ws.folders.find((item) => item.id === menu.id) : null;

  const entries: Array<[string, () => void] | null> = [];

  if (folder) {
    entries.push(
      [t("menu.open"), () => ws.setFolderId(folder.id)],
      [
        t("menu.rename"),
        () =>
          ws.askPrompt(t("menu.rename"), folder.name, (value) =>
            ws.renameFolder(folder.id, value),
          ),
      ],
      [t("menu.newMapHere"), () => ws.createMap(folder.id)],
      null,
      [
        t("menu.deleteFolder"),
        () =>
          ws.askConfirm(
            t("menu.deleteFolder"),
            tf("dialog.deleteFolder", { name: folder.name }),
            () => ws.deleteFolder(folder.id),
            t("menu.deleteFolder"),
          ),
      ],
    );
  }

  if (map) {
    entries.push(
      [t("menu.open"), () => ws.openMap(map.id)],
      [
        t("menu.rename"),
        () => ws.askPrompt(t("menu.rename"), map.title, (value) => ws.renameMap(map.id, value)),
      ],
      [t("menu.duplicate"), () => ws.duplicateMap(map.id)],
      [
        t("menu.move"),
        () =>
          ws.askChoose(
            t("dialog.moveTitle"),
            [
              { id: "", label: t("dialog.rootLabel"), color: "#8a857e" },
              ...ws.folders
                .filter((item) => item.id !== map.folderId)
                .map((item) => ({ id: item.id, label: item.name, color: item.color })),
            ],
            (chosen) => ws.moveMapToFolder(map.id, chosen || null),
          ),
      ],
      null,
      [
        t("menu.delete"),
        () =>
          ws.askConfirm(
            t("menu.delete"),
            tf("confirmDelete", { title: map.title }),
            () => ws.deleteMap(map.id),
          ),
      ],
    );
  }

  return (
    <div
      className="menu"
      id="itemMenu"
      style={{
        left: Math.min(menu.x, window.innerWidth - 210),
        top: Math.min(menu.y, window.innerHeight - 260),
      }}
    >
      {entries.map((entry, index) =>
        entry === null ? (
          <div key={`sep-${index}`} className="sep" />
        ) : (
          <button
            key={entry[0]}
            className={entry[0] === t("menu.delete") || entry[0] === t("menu.deleteFolder") ? "danger" : ""}
            onClick={() => {
              close();
              entry[1]();
            }}
          >
            {entry[0]}
          </button>
        ),
      )}
    </div>
  );
}

