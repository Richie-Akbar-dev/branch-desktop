import { useCallback, useEffect, useRef, useState } from "react";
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


  const folderName = map.folderId ? (ws.folders.find((folder) => folder.id === map.folderId)?.name ?? null) : null;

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

        {folderName && <span className="ws-crumb">{folderName} /</span>}
        <TitleInput
          key={map.id}
          title={map.title}
          label={t("map.titleLabel")}
          onSave={(value) => ws.renameMap(map.id, value)}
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

/**
 * Judul peta dengan simpan tertunda. Teks disimpan setelah berhenti mengetik
 * (500 ms) atau saat kolom kehilangan fokus, bukan setiap tombol ditekan.
 */
function TitleInput({
  title,
  label,
  onSave,
}: {
  title: string;
  label: string;
  onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState(title);
  const pending = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (pending.current !== null) {
      onSaveRef.current(pending.current);
      pending.current = null;
    }
  }, []);

  // Jika komponen dilepas sebelum waktu tunggu habis, simpan dulu yang tertunda.
  useEffect(() => flush, [flush]);

  return (
    <input
      className="ws-title"
      value={draft}
      aria-label={label}
      onChange={(event) => {
        const value = event.target.value;
        setDraft(value);
        pending.current = value;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(flush, 500);
      }}
      onBlur={flush}
    />
  );
}
