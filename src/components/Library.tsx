import { useEffect, useMemo, useRef, useState } from "react";
import { FileIcon } from "@/components/Icons";
import { useI18n, type StringKey } from "@/i18n";
import { useWorkspace } from "@/state/workspace";
import type { IdeaMap } from "@/data/types";

/** Tanggal singkat yang mengikuti bahasa antarmuka. */
function formatDate(ts: number, locale: string, t: (key: StringKey) => string): string {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  const time = d
    .toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    .replace(/\./g, ":");
  if (sameDay(d, now)) return `${t("date.today")} ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return `${t("date.yesterday")} ${time}`;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(d);
}

/**
 * Dasbor — pengelompokan map ke dalam folder, seperti pengelola berkas.
 *
 * Map yang disematkan (pin) selalu tampil paling atas, lalu sisanya diurutkan
 * menurut mode urut yang aktif. Memindahkan map dilakukan dengan menyeret
 * kartunya ke salah satu tab folder di atas (atau ke tab "Semua Peta" untuk
 * mengembalikannya ke akar).
 */
export function Library() {
  const ws = useWorkspace();
  const { t, tf, lang } = useI18n();
  const locale = lang === "en" ? "en-US" : "id-ID";

  const folders = useMemo(
    () => [...ws.folders].sort((a, b) => a.name.localeCompare(b.name, locale)),
    [ws.folders, locale],
  );

  const maps = useMemo(() => {
    const inFolder = ws.maps.filter((map) => (map.folderId ?? null) === ws.folderId);

    const query = ws.libQuery.trim().toLowerCase();
    const searched = query
      ? inFolder.filter((map) => `${map.title} ${map.summary}`.toLowerCase().includes(query))
      : inFolder;

    const byMode = (a: IdeaMap, b: IdeaMap) =>
      ws.sort === "updated"
        ? b.updatedAt - a.updatedAt
        : a.title.localeCompare(b.title, locale);

    // Pin selalu menang atas mode urut apa pun.
    return [...searched].sort(
      (a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0) || byMode(a, b),
    );
  }, [ws.maps, ws.folderId, ws.libQuery, ws.sort, locale]);

  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);

  /* Umpan balik saat map ditarik: kartu yang ditarik memudar, wadah di bawah
     kursor diberi tanda. Tanpa ini, tarikan terasa seperti tidak terjadi apa-apa. */
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [tabDrop, setTabDrop] = useState<string | null>(null); // id folder, atau "root"

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest("#itemMenu")) setMenu(null);
    };
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", () => setMenu(null));
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  /** Jatuhkan map yang sedang diseret ke sebuah tab folder. */
  const dropOnTab = (target: string | null) => (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const mapId = event.dataTransfer.getData("text/plain") || draggingId;
    setTabDrop(null);
    setDraggingId(null);
    if (!mapId) return;
    ws.moveMapToFolder(mapId, target);
  };

  const tabDragProps = (key: string, target: string | null) => ({
    onDragOver: (event: React.DragEvent) => {
      if (!draggingId) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      if (tabDrop !== key) setTabDrop(key);
    },
    onDragLeave: () => setTabDrop((current) => (current === key ? null : current)),
    onDrop: dropOnTab(target),
  });

  /* Kartu yang baru dibuat langsung masuk mode ganti nama — kursor sudah
     menunggu di namanya, tinggal ketik. */
  const [renamingId, setRenamingId] = useState<string | null>(null);

  const createAndRename = async (into: string | null) => {
    const id = await ws.createMap(into);
    if (id) setRenamingId(id);
  };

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
          <button onClick={() => ws.setSort(ws.sort === "name" ? "updated" : "name")}>
            {t(ws.sort === "name" ? "lib.sortName" : "lib.sortUpdated")}
          </button>
          <button onClick={ws.goSettings} title={t("nav.settings")}>
            ⚙
          </button>
        </div>
      </div>

      {/* ── Isi ────────────────────────────────────────────────────────── */}
      <div className="lib-body">
        <div className="folder-tabs">
          <button
            className={
              (ws.folderId === null ? "active" : "") + (tabDrop === "root" ? " drop" : "")
            }
            onClick={() => {
              ws.setFolderId(null);
              ws.setLibQuery("");
            }}
            {...tabDragProps("root", null)}
          >
            {t("nav.allMaps")}
          </button>
          {folders.map((folder) => (
            <button
              key={folder.id}
              className={
                (ws.folderId === folder.id ? "active" : "") + (tabDrop === folder.id ? " drop" : "")
              }
              onClick={() => {
                ws.setFolderId(folder.id);
                ws.setLibQuery("");
              }}
              onDoubleClick={() =>
                ws.askPrompt(t("lib.folderName"), folder.name, (value) => {
                  if (value.trim()) ws.renameFolder(folder.id, value.trim());
                })
              }
              {...tabDragProps(folder.id, folder.id)}
            >
              {folder.name}
            </button>
          ))}
          <button
            className="add-folder"
            title={t("lib.newFolder")}
            onClick={() => ws.createFolder(null)}
          >
            ＋
          </button>
        </div>

        {maps.length === 0 ? (
          <p className="empty" style={{ textAlign: "center", padding: "52px 20px" }}>
            {t("lib.empty")}
          </p>
        ) : (
          <div className="grid new-grid">
            {maps.map((map) => (
              <MapCard
                key={map.id}
                map={map}
                locale={locale}
                branchCount={ws.nodes.filter((node) => node.mapId === map.id).length}
                dragging={draggingId === map.id}
                renaming={renamingId === map.id}
                onRenameDone={() => setRenamingId(null)}
                onDragStart={() => setDraggingId(map.id)}
                onDragEnd={() => {
                  setDraggingId(null);
                  setTabDrop(null);
                }}
                onOpen={() => ws.openMap(map.id)}
                onMenu={(x, y) => setMenu({ id: map.id, x, y })}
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
        <button
          className="primary"
          style={{ marginLeft: 16 }}
          onClick={() => void createAndRename(ws.folderId)}
        >
          {t("nav.newMap")}
        </button>
      </div>

      {menu && <ItemMenu menu={menu} close={() => setMenu(null)} onRename={setRenamingId} />}
    </div>
  );
}

function MapCard({
  map,
  locale,
  branchCount,
  dragging,
  renaming,
  onRenameDone,
  onDragStart,
  onDragEnd,
  onOpen,
  onMenu,
}: {
  map: IdeaMap;
  locale: string;
  branchCount: number;
  dragging: boolean;
  renaming: boolean;
  onRenameDone: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onOpen: () => void;
  onMenu: (x: number, y: number) => void;
}) {
  const ws = useWorkspace();
  const { t, tf } = useI18n();
  const [draft, setDraft] = useState(map.title);
  const committed = useRef(false);

  useEffect(() => {
    if (renaming) {
      setDraft(map.title);
      committed.current = false;
    }
    // Sengaja hanya saat mode ganti nama dimulai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renaming]);

  const commit = () => {
    if (committed.current) return;
    committed.current = true;
    ws.renameMap(map.id, draft.trim() || t("map.untitled"));
    onRenameDone();
  };

  return (
    <div
      className={"item new-card" + (dragging ? " dragging" : "") + (map.isPinned ? " pinned" : "")}
      title={map.title || t("map.untitled")}
      draggable={!renaming}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", map.id);
        event.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      style={{ backgroundColor: map.color ? `${map.color}22` : undefined }}
    >
      <div className="card-top">
        {renaming ? (
          <input
            className="card-rename"
            autoFocus
            value={draft}
            ref={(element) => {
              if (element) {
                element.focus();
                element.select();
              }
            }}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter" || event.key === "Escape") commit();
            }}
            onBlur={commit}
          />
        ) : (
          <span className="nm">
            {map.isPinned && <span className="pinbadge" title={t("menu.unpin")}>📌</span>}
            {map.title || t("map.untitled")}
          </span>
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
        <span className="date">{formatDate(map.updatedAt, locale, t)}</span>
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
  onRename,
}: {
  menu: { id: string; x: number; y: number };
  close: () => void;
  onRename: (id: string) => void;
}) {
  const ws = useWorkspace();
  const { t } = useI18n();

  const map = ws.maps.find((item) => item.id === menu.id);
  if (!map) return null;

  const entries: Array<[string, () => void] | null> = [
    [t("menu.open"), () => ws.openMap(map.id)],
    [t("menu.rename"), () => onRename(map.id)],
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
    [map.isPinned ? t("menu.unpin") : t("menu.pin"), () => ws.togglePin(map.id)],
    null,
    // Langsung hapus tanpa dialog konfirmasi — Ctrl+Z bisa mengembalikannya.
    [t("menu.delete"), () => ws.deleteMap(map.id)],
  ];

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
            className={entry[0] === t("menu.delete") ? "danger" : ""}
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
