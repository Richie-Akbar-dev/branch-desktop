import { useEffect, useState } from "react";
import { databasePath } from "@/db/client";
import { repo } from "@/data/repo";
import { insertSamples } from "@/data/seed";
import { useI18n, type Lang } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

/**
 * Pengaturan.
 *
 * Empat hal saja, dan sengaja tidak lebih: bahasa antarmuka, tempat datamu
 * disimpan, data contoh, dan keterangan singkat tentang aplikasi ini.
 */
export function SettingsView() {
  const ws = useWorkspace();
  const { t, tf, lang, setLang } = useI18n();
  const [path, setPath] = useState("");
  const [samples, setSamples] = useState(false);

  const maps = ws.maps.length;
  const nodes = ws.nodes.length;
  const tags = new Set(ws.nodes.flatMap((node) => ws.tagsOf(node.id))).size;

  useEffect(() => {
    void (async () => {
      setPath(await databasePath().catch(() => ""));
      setSamples(await repo.hasSampleMaps().catch(() => false));
    })();
  }, []);

  const languages: Array<[Lang, string]> = [
    ["id", t("settings.langId")],
    ["mix", t("settings.langMix")],
    ["en", t("settings.langEn")],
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
          <h3>{t("settings.samples")}</h3>
          <p className="note">{t("settings.samplesHelp")}</p>
          <div className="btn-row">
            <button
              disabled={!samples}
              onClick={() =>
                ws.askConfirm(t("settings.removeSamples"), t("settings.samplesHelp"), () => {
                  void (async () => {
                    const removed = await repo.deleteSampleMaps();
                    await ws.reload();
                    setSamples(false);
                    ws.say(tf("toast.samplesRemoved", { n: removed }));
                  })();
                })
              }
            >
              {t("settings.removeSamples")}
            </button>
            <button
              disabled={samples}
              onClick={() =>
                void (async () => {
                  const added = await insertSamples(repo);
                  await ws.reload();
                  setSamples(true);
                  ws.say(tf("toast.samplesBack", { n: added }));
                })()
              }
            >
              {t("settings.reseed")}
            </button>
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
