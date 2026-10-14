import { useEffect, useMemo, useState } from "react";
import { DialogHost } from "@/components/DialogHost";
import { Library } from "@/components/Library";
import { SearchOverlay } from "@/components/SearchOverlay";
import { Toast } from "@/components/Toast";
import { initDatabase } from "@/db/client";
import { repo } from "@/data/repo";
import { buildI18n, I18nContext, isLang, useI18n, type Lang } from "@/i18n";
import { isTheme, ThemeContext, type Theme } from "@/theme";
import { SettingsView } from "@/views/SettingsView";
import { WorkspaceView } from "@/views/WorkspaceView";
import { WorkspaceProvider, useWorkspace } from "@/state/workspace";

/**
 * Titik masuk.
 *
 * Urutannya penting:
 *   1. Buka database dan terapkan migrasi
 *   2. Baca preferensi bahasa yang tersimpan
 *   3. Baru tampilkan antarmuka — dan provider ruang kerja memuat seluruh isi
 *      database setelah ini
 *
 * Mengambil data sebelum langkah 1 selesai adalah penyebab paling umum error
 * "no such table", dan errornya muncul jauh dari penyebabnya.
 */
export default function App() {
  const [lang, setLang] = useState<Lang>("mix");
  const [theme, setThemeState] = useState<Theme>("light");
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        await initDatabase();
        const saved = await repo.getSetting("language");
        if (isLang(saved)) setLang(saved);
        const savedTheme = await repo.getSetting("theme");
        if (isTheme(savedTheme)) setThemeState(savedTheme);
      } catch {
        // Kalau database gagal dibuka, provider ruang kerja yang akan
        // menampilkan pesannya — di sini cukup lanjut dengan bahasa bawaan.
      }
      setLanguageReady(true);
    })();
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

  // Tema juga disimpan permanen, dengan cara yang sama seperti bahasa.
  // Atribut data-theme dipasang di <html> supaya seluruh aplikasi ikut berubah.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const themeValue = useMemo(
    () => ({
      theme,
      setTheme: (next: Theme) => {
        setThemeState(next);
        void repo.setSetting("theme", next);
      },
    }),
    [theme],
  );

  return (
    <ThemeContext.Provider value={themeValue}>
      <I18nContext.Provider value={i18n}>
        {languageReady && (
          <WorkspaceProvider>
            <Shell />
          </WorkspaceProvider>
        )}
      </I18nContext.Provider>
    </ThemeContext.Provider>
  );
}

/** Kerangka aplikasi: satu layar penuh, lalu isinya berganti menurut layar. */
function Shell() {
  const ws = useWorkspace();
  const { t } = useI18n();
  const [searchOpen, setSearchOpen] = useState(false);

  /* Ctrl+K membuka pencarian dari layar mana pun. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
      <SaveStatus />
    </div>
  );
}

/** Indikator simpan di pojok kiri bawah, seperti status bar di Word atau Adobe. */
function SaveStatus() {
  const ws = useWorkspace();
  const { t } = useI18n();
  const label =
    ws.saveState === "saving" ? t("save.saving") : ws.saveState === "error" ? t("save.error") : t("save.saved");
  return (
    <div className={`save-status ${ws.saveState}`} role="status" aria-live="polite">
      {label}
    </div>
  );
}
