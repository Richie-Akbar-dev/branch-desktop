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
export function WorkspaceView() {
  const ws = useWorkspace();
  const { t, tf } = useI18n();
  const map = ws.activeMap;
  const [mode, setMode] = useState<"canvas" | "outline">("canvas");

  if (!map) return null;


  return (
    <>
      <header className="ws-head">
        <button
          className="back"
          id="btn-back-to-library"
          aria-label={t("lib.back")}
          onClick={ws.goLibrary}
        >
          ←
        </button>

        <input
          className="ws-title"
          value={map.title}
          aria-label={t("map.titleLabel")}
          onChange={(event) => ws.renameMap(map.id, event.target.value)}
        />

        <span className="ws-meta">{tf("node.count", { n: ws.activeNodes.length })}</span>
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
