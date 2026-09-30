import { useCallback, useEffect, useState } from "react";
import { databasePath, databaseStats, type DatabaseStats } from "@/db/client";
import { repo } from "@/data/repo";
import { insertSamples } from "@/data/seed";
import { useI18n, LANGS, type Lang } from "@/i18n";
import type { StringKey } from "@/i18n";

const LANG_LABEL: Record<Lang, StringKey> = {
  id: "settings.langId",
  mix: "settings.langMix",
  en: "settings.langEn",
};

/**
 * Halaman Pengaturan.
 *
 * Ini juga tempat paling berguna saat pengembangan: lokasi file database dan
 * jumlah isinya terpampang di sini, jadi kamu tidak perlu menebak-nebak di mana
 * datamu tersimpan saat ingin mencadangkannya.
 */
export function SettingsView({ onDataChanged }: { onDataChanged: () => void }) {
  const { t, tf, lang, setLang } = useI18n();

  const [path, setPath] = useState("");
  const [stats, setStats] = useState<DatabaseStats | null>(null);
  const [hasSamples, setHasSamples] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [filePath, counts, samples] = await Promise.all([
      databasePath(),
      databaseStats(),
      repo.hasSampleMaps(),
    ]);
    setPath(filePath);
    setStats(counts);
    setHasSamples(samples);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function removeSamples() {
    setBusy(true);
    try {
      const removed = await repo.deleteSampleMaps();
      setNote(tf("settings.removed", { count: removed }));
      await refresh();
      onDataChanged();
    } finally {
      setBusy(false);
    }
  }

  async function restoreSamples() {
    setBusy(true);
    try {
      const added = await insertSamples(repo);
      setNote(tf("settings.restored", { count: added }));
      await refresh();
      onDataChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings">
      <header className="settings-head">
        <h2>{t("settings.title")}</h2>
        <p>{t("settings.subtitle")}</p>
      </header>

      {/* ---------------------------------------------------------- Bahasa */}
      <section className="card">
        <h3>{t("settings.language")}</h3>
        <div className="segmented" role="group" aria-label={t("settings.language")}>
          {LANGS.map((option) => (
            <button
              key={option}
              className={option === lang ? "segment active" : "segment"}
              onClick={() => setLang(option)}
              aria-pressed={option === lang}
            >
              {t(LANG_LABEL[option])}
            </button>
          ))}
        </div>
        <p className="hint">{t("settings.languageHelp")}</p>
      </section>

      {/* ------------------------------------------------------------ Data */}
      <section className="card">
        <h3>{t("settings.data")}</h3>

        <div className="row">
          <span className="row-label">{t("settings.dbPath")}</span>
          <code className="path" title={path}>
            {path || "…"}
          </code>
        </div>

        <div className="row">
          <span className="row-label">{t("settings.stats")}</span>
          <span className="stats">
            {stats ? (
              <>
                <strong>{stats.maps}</strong> {t("settings.statMaps")}
                <span className="sep">·</span>
                <strong>{stats.nodes}</strong> {t("settings.statNodes")}
                <span className="sep">·</span>
                <strong>{stats.tags}</strong> {t("settings.statTags")}
              </>
            ) : (
              "…"
            )}
          </span>
        </div>
      </section>

      {/* -------------------------------------------------- Data contoh */}
      <section className="card">
        <h3>{t("settings.samples")}</h3>
        <p className="hint">{t("settings.samplesHelp")}</p>

        <div className="actions">
          <button onClick={removeSamples} disabled={busy || !hasSamples}>
            {t("settings.removeSamples")}
          </button>
          <button onClick={restoreSamples} disabled={busy || hasSamples}>
            {t("settings.reseedSamples")}
          </button>
        </div>

        {note && <p className="note">{note}</p>}
      </section>

      {/* ---------------------------------------------------------- Tentang */}
      <section className="card">
        <h3>{t("settings.aboutTitle")}</h3>
        <p className="hint">{t("settings.aboutBody")}</p>
      </section>
    </div>
  );
}
