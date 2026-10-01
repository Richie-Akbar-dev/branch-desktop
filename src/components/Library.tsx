import { useEffect, useMemo, useState } from "react";
import { FileIcon, FolderIcon } from "@/components/Icons";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";
import type { Folder, IconSize, IdeaMap, LibraryFilter } from "@/data/types";
import type { StringKey } from "@/i18n";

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

    const sorted = [...searched];
    if (ws.sort === "updated") sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    else sorted.sort((a, b) => a.title.localeCompare(b.title, lang === "en" ? "en" : "id"));
    return sorted;
  }, [ws.maps, ws.folderId, ws.filter, ws.libQuery, ws.sort, crossFolder, lang]);

  const path = useMemo(() => {
    const trail: Folder[] = [];
    let current = ws.folders.find((folder) => folder.id === ws.folderId) ?? null;
    while (current) {
      trail.unshift(current);
      current = current.parentId
        ? (ws.folders.find((folder) => folder.id === current!.parentId) ?? null)
        : null;
    }
    return trail;
  }, [ws.folders, ws.folderId]);

  const [menu, setMenu] = useState<{
    kind: "folder" | "map";
    id: string;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest("#itemMenu")) setMenu(null);
    };
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", () => setMenu(null));
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  const title =
    ws.filter === "favorites"
      ? t("nav.favorites")
      : ws.filter === "archive"
        ? t("nav.archive")
        : t("nav.allMaps");

  const sizeButton = (size: IconSize, glyph: string, label: StringKey) => (
    <button
      className={ws.iconSize === size ? "sel-on" : ""}
      onClick={() => ws.setIconSize(size)}
      title={t(label)}
    >
      {glyph}
    </button>
  );

  function dropOn(targetFolderId: string | null) {
    return (event: React.DragEvent) => {
      event.preventDefault();
      const mapId = event.dataTransfer.getData("text/plain");
      if (!mapId) return;
      ws.moveMapToFolder(mapId, targetFolderId);
    };
  }

  return (
    <div className="library">
      {/* ── Bilah perkakas ─────────────────────────────────────────────── */}
      <div className="lib-bar">
        <div className="crumbs">
          {crossFolder ? (
            <span className="here">{title}</span>
          ) : (
            <>
              <button onClick={() => ws.setFolderId(null)}>{title}</button>
              {path.map((folder, index) =>
                index === path.length - 1 ? (
                  <span key={folder.id} className="here">
                    <span className="sep">/</span> {folder.name}
                  </span>
                ) : (
                  <button key={folder.id} onClick={() => ws.setFolderId(folder.id)}>
                    <span className="sep">/</span> {folder.name}
                  </button>
                ),
              )}
            </>
          )}
        </div>

        <div className="viewgrp">
          {(["all", "favorites", "archive"] as LibraryFilter[]).map((key) => (
            <button
              key={key}
              className={ws.filter === key ? "on" : ""}
              onClick={() => {
                ws.setFilter(key);
                ws.setFolderId(null);
              }}
            >
              {t(key === "all" ? "nav.allMaps" : key === "favorites" ? "nav.favorites" : "nav.archive")}
            </button>
          ))}
        </div>

        <input
          className="lib-search"
          placeholder={t("lib.searchPlaceholder")}
          value={ws.libQuery}
          onChange={(event) => ws.setLibQuery(event.target.value)}
        />

        <div className="lib-tools">
          <div className="viewgrp">
            {sizeButton("large", "▦", "lib.sizeLarge")}
            {sizeButton("medium", "▤", "lib.sizeMedium")}
            {sizeButton("small", "▥", "lib.sizeSmall")}
          </div>
          <button onClick={() => ws.setSort(ws.sort === "name" ? "updated" : "name")}>
            {t(ws.sort === "name" ? "lib.sortName" : "lib.sortUpdated")}
          </button>
          <button onClick={() => ws.createFolder(ws.folderId)}>{t("lib.newFolder")}</button>
          <button className="primary" onClick={() => ws.createMap(ws.folderId)}>
            {t("nav.newMap")}
          </button>
          <button onClick={ws.goSettings} title={t("nav.settings")}>
            ⚙
          </button>
        </div>
      </div>

      {/* ── Isi ────────────────────────────────────────────────────────── */}
      <div className="lib-body">
        {folders.length === 0 && maps.length === 0 ? (
          <p className="empty" style={{ textAlign: "center", padding: "52px 20px" }}>
            {t("lib.empty")}
          </p>
        ) : (
          <div className={`grid ${ws.iconSize}`}>
            {folders.map((folder) => {
              const count = countInFolder(folder.id, ws.folders, ws.maps);
              return (
                <div
                  key={folder.id}
                  className="item fld"
                  title={folder.name}
                  onClick={() => {
                    ws.setFolderId(folder.id);
                    ws.setLibQuery("");
                  }}
                  onDoubleClick={() => ws.renameFolder(folder.id, folder.name)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={dropOn(folder.id)}
                >
                  <button
                    className="dots"
                    title="…"
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenu({ kind: "folder", id: folder.id, x: event.clientX, y: event.clientY });
                    }}
                  >
                    ⋯
                  </button>
                  <span className="ic" style={{ color: folder.color }}>
                    <FolderIcon />
                  </span>
                  <span className="nm">{folder.name}</span>
                  <span className="mt">
                    {count === 0 ? t("lib.folderEmpty") : tf("lib.folderCount", { n: count })}
                  </span>
                </div>
              );
            })}

            {maps.map((map) => (
              <MapCard
                key={map.id}
                map={map}
                showFolder={crossFolder}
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
      </div>

      {menu && <ItemMenu menu={menu} close={() => setMenu(null)} />}
    </div>
  );
}

function MapCard({
  map,
  showFolder,
  folderName,
  onOpen,
  onMenu,
}: {
  map: IdeaMap;
  showFolder: boolean;
  folderName: string | null;
  onOpen: () => void;
  onMenu: (x: number, y: number) => void;
}) {
  const { t, tf } = useI18n();
  const ws = useWorkspace();

  return (
    <div
      className="item mf"
      title={map.title}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", map.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        // Menjatuhkan map ke atas map lain = pindah ke folder map tujuan itu.
        event.preventDefault();
        const draggedId = event.dataTransfer.getData("text/plain");
        if (!draggedId || draggedId === map.id) return;
        ws.moveMapToFolder(draggedId, map.folderId ?? null);
      }}
      onClick={onOpen}
    >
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
      <span className="ic" style={{ color: map.color ?? "#8a857e" }}>
        <FileIcon />
      </span>
      <span className="nm">{map.title}</span>
      <span className="mt">
        {showFolder
          ? tf("lib.inFolder", { name: folderName ?? t("lib.back") })
          : tf("lib.mapMeta", { n: ws.nodes.filter((node) => node.mapId === map.id).length })}
        {map.isFavorite ? " · ★" : ""}
      </span>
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

/** Jumlah map di dalam sebuah folder, dihitung sampai ke sub-foldernya. */
function countInFolder(folderId: string, folders: Folder[], maps: IdeaMap[]): number {
  const direct = maps.filter((map) => (map.folderId ?? null) === folderId).length;
  return folders
    .filter((folder) => (folder.parentId ?? null) === folderId)
    .reduce((sum, folder) => sum + countInFolder(folder.id, folders, maps), 0) + direct;
}
