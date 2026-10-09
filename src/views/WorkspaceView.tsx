import { useEffect, useRef, useState } from "react";
import { Canvas } from "@/components/Canvas";
import { DetailPanel } from "@/components/DetailPanel";
import { Outline } from "@/components/Outline";
import { useI18n } from "@/i18n";
import type { IdeaMap } from "@/data/types";
import { useWorkspace } from "@/state/workspace";

/**
 * Ruang kerja satu peta: kepala halaman, papan (canvas atau pohon), dan panel
 * penjelasan.
 *
 * Tidak ada sidebar di sini — jalan pulang ke daftar peta ada di tombol
 * "← Semua Map" di kiri atas.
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

        {/* key per map: state draf reset saat berpeta, dan input tidak pernah
            "dilompati" oleh round-trip database. */}
        <MapTitleInput key={map.id} map={map} />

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

/**
 * Kotak judul peta dengan draf lokal.
 *
 * Masalah lama: setiap ketikan langsung dipaksa lewat aturan "kosong = Tanpa
 * judul", jadi pengguna tidak pernah bisa mengosongkan kotak untuk mengetik
 * ulang. Sekarang ketikan disimpan dengan debounce apa adanya; judul kosong
 * baru dirapikan menjadi teks bawaan saat kotak kehilangan fokus.
 */
function MapTitleInput({ map }: { map: IdeaMap }) {
  const ws = useWorkspace();
  const { t } = useI18n();
  const [draft, setDraft] = useState(map.title);
  const timer = useRef<number | null>(null);
  const latest = useRef(draft);
  latest.current = draft;

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const commit = (value: string) => {
    ws.renameMap(map.id, value);
  };

  return (
    <input
      className="ws-title"
      value={draft}
      aria-label={t("map.titleLabel")}
      placeholder={t("map.untitled")}
      onChange={(event) => {
        const value = event.target.value;
        setDraft(value);
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => commit(value), 300);
      }}
      onBlur={() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        const clean = latest.current.trim();
        // Judul kosong dirapikan hanya saat pengguna sudah selesai mengetik.
        if (!clean) {
          setDraft(t("map.untitled"));
          commit(t("map.untitled"));
        } else if (clean !== latest.current) {
          commit(clean);
        }
      }}
    />
  );
}
