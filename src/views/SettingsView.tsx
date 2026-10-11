import { useEffect, useState } from "react";
import { databasePath } from "@/db/client";
import { repo } from "@/data/repo";
import { useI18n, type Lang } from "@/i18n";
import { useWorkspace } from "@/state/workspace";
import { useTheme, type Theme } from "@/theme";

/**
 * Pengaturan.
 *
 * Empat hal saja: bahasa antarmuka, tampilan terang/gelap, tempat datamu
 * disimpan, dan keterangan singkat tentang aplikasi ini.
 */
export function SettingsView() {
  const ws = useWorkspace();
  const { t, lang, setLang } = useI18n();
  const { theme, setTheme } = useTheme();
  const [path, setPath] = useState("");

  const maps = ws.maps.length;
  const nodes = ws.nodes.length;
  const tags = new Set(ws.nodes.flatMap((node) => ws.tagsOf(node.id))).size;

  useEffect(() => {
    void (async () => {
      setPath(await databasePath().catch(() => ""));
    })();
  }, []);

  const languages: Array<[Lang, string]> = [
    ["id", t("settings.langId")],
    ["mix", t("settings.langMix")],
    ["en", t("settings.langEn")],
  ];

  const themes: Array<[Theme, string]> = [
    ["light", t("settings.themeLight")],
    ["dark", t("settings.themeDark")],
  ];

  return (
    <div className="settings">
      <div className="inner">
        <button className="back" onClick={ws.goLibrary}>
          ← {t("lib.back")}
        </button>

        <h2 style={{ marginTop: 10 }}>{t("settings.title")}</h2>
        <p className="sub">{t("settings.sub")}</p>

        <section className="card">
          <h3>{t("settings.language")}</h3>
          <div className="seg-wide">
            {languages.map(([code, label]) => (
              <button
                key={code}
                className={lang === code ? "on" : ""}
                data-lang={code}
                onClick={() => {
                  setLang(code);
                  void repo.setSetting("language", code);
                  ws.say(t("toast.lang"));
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="note">{t("settings.languageHelp")}</p>
        </section>

        <section className="card">
          <h3>{t("settings.appearance")}</h3>
          <div className="seg-wide">
            {themes.map(([code, label]) => (
              <button
                key={code}
                className={theme === code ? "on" : ""}
                data-theme-option={code}
                onClick={() => setTheme(code)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="note">{t("settings.appearanceHelp")}</p>
        </section>

        <section className="card">
          <h3>{t("settings.data")}</h3>
          <div className="kv">
            <span className="k">{t("settings.dbPath")}</span>
            <code>{path || "…"}</code>
          </div>
          <div className="kv">
            <span className="k">{t("settings.stats")}</span>
            <span className="v">
              <strong>{maps}</strong> {t("settings.maps")} · <strong>{nodes}</strong>{" "}
              {t("settings.nodes")} · <strong>{tags}</strong> {t("settings.tags")}
            </span>
          </div>
        </section>

        <section className="card">
          <h3>{t("settings.about")}</h3>
          <p className="note">{t("settings.aboutBody")}</p>
        </section>
      </div>
    </div>
  );
}
