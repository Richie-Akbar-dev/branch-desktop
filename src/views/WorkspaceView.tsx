import { useState } from "react";
import { Canvas } from "@/components/Canvas";
import { DetailPanel } from "@/components/DetailPanel";
import { Outline } from "@/components/Outline";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

/**
 * Ruang kerja satu peta: kepala halaman, papan (canvas atau pohon), dan panel
 * penjelasan.
 *
 * Tidak ada sidebar di sini — jalan pulang ke daftar peta ada di tombol
 * "← Semua Map" di kiri atas, dan nama folder asal peta ditampilkan di
 * sebelahnya supaya konteksnya tidak hilang.
 */
export function WorkspaceView({ onSearch }: { onSearch: () => void }) {
  const ws = useWorkspace();
  const { t, tf } = useI18n();
  const map = ws.activeMap;
  const [mode, setMode] = useState<"canvas" | "outline">("canvas");

  if (!map) return null;

  const folder = ws.folders.find((item) => item.id === map.folderId) ?? null;

  return (
    <>
      <header className="ws-head">
        <button className="back" onClick={ws.goLibrary}>
          ← {t("lib.back")}
        </button>
        {folder && <span className="ws-crumb">/ {folder.name}</span>}

        <input
          className="ws-title"
          value={map.title}
          aria-label={t("map.titleLabel")}
          onChange={(event) => ws.renameMap(map.id, event.target.value)}
        />

        <span className="ws-meta">{tf("node.count", { n: ws.activeNodes.length })}</span>

        <div className="actions">
          <button onClick={onSearch}>{t("head.search")}</button>
          <button onClick={() => ws.createNode(null)}>{t("head.newCentral")}</button>
          <button onClick={() => ws.toggleFavorite(map.id)}>
            {map.isFavorite ? t("head.favorited") : t("head.favorite")}
          </button>
          <button onClick={() => ws.toggleArchive(map.id)}>
            {map.isArchived ? t("head.restore") : t("head.archive")}
          </button>
          <button onClick={() => ws.duplicateMap(map.id)}>{t("head.duplicate")}</button>
        </div>
      </header>

      <div className="panes">
        <section className="pane-left">
          <div className="pane-bar">
            <div className="seg">
              <button className={mode === "canvas" ? "on" : ""} onClick={() => setMode("canvas")}>
                {t("mode.canvas")}
              </button>
              <button className={mode === "outline" ? "on" : ""} onClick={() => setMode("outline")}>
                {t("mode.outline")}
              </button>
            </div>
            <div className="right">
              {/* Cabang baru masuk ke bawah cabang yang sedang dipilih. Kalau
                  belum ada yang dipilih, yang dibuat adalah ide pusatnya. */}
              <button onClick={() => ws.createNode(ws.activeNodeId)}>{t("pane.addBranch")}</button>
            </div>
          </div>

          {mode === "canvas" ? <Canvas /> : <Outline />}
        </section>

        <section className="pane-right">
          <DetailPanel />
        </section>
      </div>
    </>
  );
}
