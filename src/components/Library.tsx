import { useEffect, useMemo, useRef, useState } from "react";
import { FileIcon } from "@/components/Icons";
import { useI18n, type Lang } from "@/i18n";
import { useWorkspace } from "@/state/workspace";
import type { IdeaMap } from "@/data/types";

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
 * Dasbor — pengelompokan map ke dalam folder, seperti pengelola berkas.
 *
 * Catatan penting soal penyaringan: "Semua Map" mengikuti folder yang sedang
 * dibuka, sedangkan Favorit dan Arsip MENEMBUS semua folder. Kalau tidak,
 * menekan "Favorit" dari dalam sebuah folder akan tampak kosong padahal isinya
 * ada di folder lain.
 */
export function Library() {
  const ws = useWorkspace();
  const { t, tf, lang } = useI18n();

  const crossFolder = ws.filter !== "all";

  /* Bilah folder hanya menampilkan folder tingkat atas. Sub-folder dibuka dari induknya. */
  const topFolders = useMemo(() => ws.folders.filter((folder) => !folder.parentId), [ws.folders]);

  /* Jumlah cabang per map, dihitung sekali untuk semua kartu. */
  const branchCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const node of ws.nodes) counts.set(node.mapId, (counts.get(node.mapId) ?? 0) + 1);
    return counts;
  }, [ws.nodes]);

  const folders = useMemo(() => {
    if (crossFolder) return [];
    return ws.folders
      .filter((folder) => (folder.parentId ?? null) === (ws.folderId ?? null))
      .sort((a, b) => a.name.localeCompare(b.name, lang === "en" ? "en" : "id"));
  }, [ws.folders, ws.folderId, crossFolder, lang]);

  const maps = useMemo(() => {
    const base = ws.maps.filter((map) =>
      crossFolder ? true : (map.folderId ?? null) === (ws.folderId ?? null),
    );

    const filtered = base.filter((map) => {
      if (ws.filter === "archive") return map.isArchived;
      if (map.isArchived) return false;
      if (ws.filter === "favorites") return map.isFavorite;
      return true;
    });

    const query = ws.libQuery.trim().toLowerCase();
    const searched = query
      ? filtered.filter((map) =>
          `${map.title} ${map.summary}`.toLowerCase().includes(query),
        )
      : filtered;

    // Selalu dari yang paling baru dibuka.
    return [...searched].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
  }, [ws.maps, ws.folderId, ws.filter, ws.libQuery, crossFolder]);

  const [menu, setMenu] = useState<{
    kind: "folder" | "map";
    id: string;
    x: number;
    y: number;
  } | null>(null);

  /* Umpan balik saat map ditarik: kartu yang ditarik memudar, wadah di bawah
     kursor diberi tanda. Tanpa ini, tarikan terasa seperti tidak terjadi apa-apa. */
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

  /* Ctrl+N membuat map baru. Komponen ini hanya tampil di dasbor, jadi tombol ini
     tidak aktif di halaman lain. Map langsung dibuat dengan nama default, dan
     kolom namanya diaktifkan di kartu tanpa berpindah ke kanvas. */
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

  /** Melepas map ke sebuah wadah: folder, map lain, atau remah roti. */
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

  return (
    <div className="library">
      {/* ── Bilah perkakas ─────────────────────────────────────────────── */}
      <div className="lib-bar">
        <div className="app-title-logo">Branch</div>

        <input
          className="lib-search"
          placeholder={t("lib.searchPlaceholder")}
          value={ws.libQuery}
          onChange={(event) => ws.setLibQuery(event.target.value)}
        />

        <div className="lib-tools">
          <button onClick={ws.goSettings} title={t("nav.settings")}>
            ⚙
          </button>
        </div>
      </div>

      {/* ── Isi ────────────────────────────────────────────────────────── */}
      <div className="lib-body">
        <div className="folder-tabs">
          <button className={ws.folderId === null ? "active" : ""} onClick={() => { ws.setFolderId(null); ws.setLibQuery(""); }}>
            {t("folder.all")}
          </button>
          {topFolders.map((folder) => (
            <button
              key={folder.id}
              className={ws.folderId === folder.id ? "active" : ""}
              onClick={() => { ws.setFolderId(folder.id); ws.setLibQuery(""); }}
            >
              {folder.name}
            </button>
          ))}
        </div>

        {maps.length === 0 ? (
          <p className="empty lib-empty">
            {t("lib.empty")}
          </p>
        ) : (
          <div className="grid new-grid">
            {maps.map((map) => (
              <MapCard
                key={map.id}
                map={map}
                showFolder={crossFolder}
                branchCount={branchCounts.get(map.id) ?? 0}
                renaming={ws.freshMapId === map.id}
                onRename={(title) => {
                  ws.clearFreshMap();
                  if (title !== null) ws.renameMap(map.id, title);
                }}
                dragging={draggingId === map.id}
                drop={dropTarget === map.id}
                onDragStart={() => setDraggingId(map.id)}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDropTarget(null);
                }}
                onDragOver={hoverOn(map.id)}
                onDragLeave={() =>
                  setDropTarget((current) => (current === map.id ? null : current))
                }
                onDrop={dropOn(map.folderId ?? null)}
                onOpen={() => ws.openMap(map.id)}
                onMenu={(x, y) => setMenu({ kind: "map", id: map.id, x, y })}
                folderName={
                  map.folderId
                    ? (ws.folders.find((folder) => folder.id === map.folderId)?.name ?? null)
                    : null
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Baris status ───────────────────────────────────────────────── */}
      <div className="lib-foot">
        <span>{tf("lib.status", { f: folders.length, m: maps.length })}</span>
        <span className="grow" />
        <span>{t("lib.dragHint")}</span>
        <button className="primary lib-new" onClick={() => ws.createMap(ws.folderId)}>
          {t("nav.newMap")}
        </button>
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

function MapCard({
  map,
  showFolder: _showFolder,
  folderName: _folderName,
  branchCount,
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
  showFolder: boolean;
  folderName: string | null;
  branchCount: number;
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

  return (
    <div
      className={"item new-card" + (dragging ? " dragging" : "") + (drop ? " drop" : "")}
      title={map.title}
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
      style={{ backgroundColor: map.color ? `${map.color}22` : undefined }}
    >
      <div className="card-top">
        {renaming ? (
          <RenameField initial={map.title} onDone={onRename} />
        ) : (
          <span className="nm">{map.title}</span>
        )}
        <button
          className="dots"
          title="…"
          onClick={(event) => {
            event.stopPropagation();
            onMenu(event.clientX, event.clientY);
          }}
        >
          ⋯
        </button>
      </div>
      <div className="card-mid">
        <span className="summary">{map.summary || tf("lib.mapMeta", { n: branchCount })}</span>
      </div>
      <div className="card-bot">
        <span className="date">
          {formatDate(map.updatedAt, lang, t("date.today"), t("date.yesterday"))}
        </span>
        <span className="ic">
          <FileIcon />
        </span>
      </div>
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
        map.isArchived ? t("menu.restore") : t("menu.archive"),
        () => ws.toggleArchive(map.id),
      ],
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

