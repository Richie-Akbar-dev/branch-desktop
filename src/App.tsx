import { useCallback, useEffect, useMemo, useState } from "react";
import { DialogHost } from "@/components/DialogHost";
import { Library } from "@/components/Library";
import { SearchOverlay } from "@/components/SearchOverlay";
import { Toast } from "@/components/Toast";
import { initDatabase } from "@/db/client";
import { repo } from "@/data/repo";
import { buildI18n, I18nContext, isLang, useI18n, type Lang } from "@/i18n";
import { SettingsView } from "@/views/SettingsView";
import { WorkspaceView } from "@/views/WorkspaceView";
import { WorkspaceProvider, useWorkspace } from "@/state/workspace";
import {
  applyTheme,
  isThemePref,
  ThemeContext,
  type ThemePref,
} from "@/state/theme";

/**
 * Titik masuk.
 *
 * Urutannya penting:
 *   1. Buka database dan terapkan migrasi
 *   2. Baca preferensi bahasa dan tema yang tersimpan
 *   3. Baru tampilkan antarmuka — dan provider ruang kerja memuat seluruh isi
 *      database setelah ini
 *
 * Mengambil data sebelum langkah 1 selesai adalah penyebab paling umum error
 * "no such table", dan errornya muncul jauh dari penyebabnya.
 */
export default function App() {
  const [lang, setLang] = useState<Lang>("id");
  const [languageReady, setLanguageReady] = useState(false);
  const [themePref, setThemePrefState] = useState<ThemePref>("system");

  useEffect(() => {
    void (async () => {
      try {
        await initDatabase();
        const saved = await repo.getSetting("language");
        if (isLang(saved)) setLang(saved);
        // Nilai lama "mix" (bahasa campuran) otomatis jatuh ke "id" karena
        // isLang() hanya menerima "id" | "en".
        const savedTheme = await repo.getSetting("theme");
        if (isThemePref(savedTheme)) setThemePrefState(savedTheme);
      } catch {
        // Kalau database gagal dibuka, provider ruang kerja yang akan
        // menampilkan pesannya — di sini cukup lanjut dengan bawaan.
      }
      setLanguageReady(true);
    })();
  }, []);

  /* Terapkan tema + ikuti perubahan OS selama preferensinya "system". */
  useEffect(() => {
    applyTheme(themePref);
    if (themePref !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [themePref]);

  const setThemePref = useCallback((next: ThemePref) => {
    setThemePrefState(next);
    void repo.setSetting("theme", next);
  }, []);

  // Mengubah bahasa langsung disimpan ke database, jadi pilihannya bertahan
  // setelah aplikasi ditutup.
  const i18n = useMemo(
    () =>
      buildI18n(lang, (next) => {
        setLang(next);
        void repo.setSetting("language", next);
      }),
    [lang],
  );

  return (
    <I18nContext.Provider value={i18n}>
      <ThemeContext.Provider value={{ pref: themePref, setPref: setThemePref }}>
        {languageReady && (
          <WorkspaceProvider>
            <Shell />
          </WorkspaceProvider>
        )}
      </ThemeContext.Provider>
    </I18nContext.Provider>
  );
}

/** Kerangka aplikasi: satu layar penuh, lalu isinya berganti menurut layar. */
function Shell() {
  const ws = useWorkspace();
  const { t } = useI18n();
  const [searchOpen, setSearchOpen] = useState(false);

  /* Pintasan global: Ctrl+K pencarian, Ctrl+S simpan, Ctrl+Z undo. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;

      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
        return;
      }

      if (mod && event.key.toLowerCase() === "s") {
        // Semua perubahan sebenarnya sudah langsung masuk ke SQLite; Ctrl+S
        // memberi kepastian visual yang sama seperti aplikasi lain.
        event.preventDefault();
        ws.noteSaved();
        return;
      }

      if (mod && !event.shiftKey && event.key.toLowerCase() === "z") {
        // Jangan menelan Ctrl+Z milik kotak teks — undo di sini khusus
        // penghapusan, bukan undo ketikan.
        const active = document.activeElement;
        const typing =
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          (active instanceof HTMLElement && active.isContentEditable);
        if (typing) return;
        event.preventDefault();
        ws.undo();
        return;
      }

      if (event.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ws]);

  return (
    <div className="shell full">
      <main className="workspace">
        {ws.error ? (
          <div className="placeholder">
            <h2>{t("boot.errorTitle")}</h2>
            <p>{ws.error}</p>
            <p className="muted">{t("boot.errorHint")}</p>
          </div>
        ) : !ws.ready ? (
          <div className="placeholder">
            <h2>branch</h2>
            <p>{t("boot.loading")}</p>
          </div>
        ) : ws.screen === "settings" ? (
          <SettingsView />
        ) : ws.screen === "workspace" && ws.activeMap ? (
          <WorkspaceView />
        ) : (
          <Library />
        )}
      </main>

      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
      <DialogHost />
      <Toast />
    </div>
  );
}
