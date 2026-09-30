import { useCallback, useEffect, useMemo, useState } from "react";
import { BranchTree } from "@/components/BranchTree";
import { repo } from "@/data/repo";
import { seedIfEmpty } from "@/data/seed";
import { buildTree } from "@/data/tree";
import type { IdeaMap, IdeaNode } from "@/data/types";
import { confirm } from "@tauri-apps/plugin-dialog";
import { initDatabase } from "@/db/client";
import { buildI18n, I18nContext, isLang, useI18n, type Lang } from "@/i18n";
import { SettingsView } from "@/views/SettingsView";

type View = "all" | "favorites" | "archive" | "settings";

/**
 * Titik masuk.
 *
 * Perhatikan urutannya, karena urutan ini penting:
 *   1. Buka database dan terapkan migrasi
 *   2. Baca preferensi bahasa yang tersimpan
 *   3. Isi data contoh kalau database masih kosong
 *   4. Baru tampilkan antarmuka
 *
 * Mengambil data sebelum langkah 1 selesai adalah penyebab paling umum error
 * "no such table" — dan errornya muncul di tempat yang jauh dari penyebabnya.
 */
export default function App() {
  const [lang, setLang] = useState<Lang>("mix");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        await initDatabase();
        const saved = await repo.getSetting("language");
        if (isLang(saved)) setLang(saved);
        await seedIfEmpty(repo);
        setReady(true);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    })();
  }, []);

  // Mengubah bahasa langsung menyimpannya ke database, jadi pilihannya bertahan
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
      {error ? <BootError message={error} /> : !ready ? <BootLoading /> : <Shell />}
    </I18nContext.Provider>
  );
}

function BootLoading() {
  const { t } = useI18n();
  return (
    <div className="boot">
      <h1>branch</h1>
      <p>{t("boot.loading")}</p>
    </div>
  );
}

function BootError({ message }: { message: string }) {
  const { t } = useI18n();
  return (
    <div className="boot boot-error">
      <h1>{t("boot.errorTitle")}</h1>
      <pre>{message}</pre>
      <p>{t("boot.errorHint")}</p>
    </div>
  );
}

function Shell() {
  const { t } = useI18n();

  const [view, setView] = useState<View>("all");
  const [maps, setMaps] = useState<IdeaMap[]>([]);
  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  const [nodes, setNodes] = useState<IdeaNode[]>([]);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);

  const refreshMaps = useCallback(async () => {
    const list = await repo.listMaps({
      archived: view === "archive",
      favorite: view === "favorites" ? true : undefined,
    });
    setMaps(list);

    // Map yang sedang dibuka mungkin tidak ada lagi di daftar ini (misalnya baru
    // saja diarsipkan). Kalau begitu, pindah ke map pertama yang tersedia —
    // bukan tetap menampilkan map yang sudah tidak ada di sidebar.
    setActiveMapId((current) =>
      current && list.some((map) => map.id === current) ? current : (list[0]?.id ?? null),
    );
  }, [view]);

  useEffect(() => {
    void refreshMaps();
  }, [refreshMaps]);

  const reloadNodes = useCallback(async () => {
    if (!activeMapId) return;
    const list = await repo.listNodes(activeMapId);
    setNodes(list);
    setActiveNodeId((current) =>
      current && list.some((node) => node.id === current) ? current : (list[0]?.id ?? null),
    );
  }, [activeMapId]);

  useEffect(() => {
    void reloadNodes();
  }, [reloadNodes]);

  const tree = useMemo(() => buildTree(nodes), [nodes]);
  const activeMap = maps.find((map) => map.id === activeMapId) ?? null;
  const activeNode = nodes.find((node) => node.id === activeNodeId) ?? null;

  const openMap = useCallback((id: string) => {
    setView((current) => (current === "settings" ? "all" : current));
    setActiveMapId(id);
    setActiveNodeId(null);
  }, []);

  async function createMap() {
    const map = await repo.createMap({ title: t("map.untitled") });
    if (view === "archive" || view === "favorites") setView("all");
    setActiveMapId(map.id);
    await refreshMaps();
  }

  async function addBranch(parent: IdeaNode | null) {
    if (!activeMapId) return;
    const created = await repo.createNode({
      mapId: activeMapId,
      parentId: parent ? parent.id : null,
      title: parent ? t("node.newBranch") : t("node.centralIdea"),
    });
    await reloadNodes();
    setActiveNodeId(created.id);
  }

  async function patchNode(id: string, patch: Partial<IdeaNode>) {
    await repo.updateNode(id, patch);
    await reloadNodes();
  }

  async function removeNode(id: string) {
    await repo.deleteNode(id);
    setActiveNodeId(null);
    await reloadNodes();
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">branch</div>

        <nav>
          {(
            [
              ["all", "nav.allMaps"],
              ["favorites", "nav.favorites"],
              ["archive", "nav.archive"],
              ["settings", "nav.settings"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              className={view === key ? "nav active" : "nav"}
              onClick={() => setView(key)}
            >
              {t(label)}
            </button>
          ))}
        </nav>

        {view !== "settings" && (
          <>
            <button className="primary" onClick={createMap}>
              {t("nav.newMap")}
            </button>

            <div className="map-list">
              {maps.length === 0 && <p className="empty">{t("empty.noMaps")}</p>}
              {maps.map((map) => (
                <button
                  key={map.id}
                  className={map.id === activeMapId ? "map active" : "map"}
                  onClick={() => openMap(map.id)}
                >
                  <span className="map-title">{map.title}</span>
                  {map.isSample && <span className="badge">{t("badge.sample")}</span>}
                </button>
              ))}
            </div>
          </>
        )}
      </aside>

      <main className="workspace">
        {view === "settings" ? (
          <SettingsView onDataChanged={() => void refreshMaps()} />
        ) : !activeMap ? (
          <div className="placeholder">
            <h2>{t("empty.pickMapTitle")}</h2>
            <p>{t("empty.pickMapBody")}</p>
          </div>
        ) : (
          <>
            <header className="workspace-head">
              <input
                className="map-heading"
                value={activeMap.title}
                onChange={async (event) => {
                  await repo.updateMap(activeMap.id, { title: event.target.value });
                  await refreshMaps();
                }}
              />

              <div className="head-actions">
                <button onClick={() => addBranch(null)}>{t("head.newCentral")}</button>

                <button
                  onClick={async () => {
                    await repo.updateMap(activeMap.id, { isFavorite: !activeMap.isFavorite });
                    // Favorit menghilang dari daftar "Favorites" saat dimatikan,
                    // jadi tampilan perlu dihitung ulang, bukan sekadar diubah.
                    await refreshMaps();
                  }}
                >
                  {activeMap.isFavorite ? t("head.favorited") : t("head.favorite")}
                </button>

                <button
                  onClick={async () => {
                    await repo.updateMap(activeMap.id, { isArchived: !activeMap.isArchived });
                    await refreshMaps();
                  }}
                >
                  {activeMap.isArchived ? t("head.restore") : t("head.archive")}
                </button>

                <button
                  onClick={async () => {
                    const copy = await repo.duplicateMap(activeMap.id);
                    if (copy) {
                      setView("all");
                      setActiveMapId(copy.id);
                      await refreshMaps();
                    }
                  }}
                >
                  {t("head.duplicate")}
                </button>
              </div>
            </header>

            <div className="panes">
              <section className="outline">
                <div className="pane-head">
                  <span>{t("pane.outline")}</span>
                  <button onClick={() => activeNode && addBranch(activeNode)} disabled={!activeNode}>
                    {t("pane.addBranch")}
                  </button>
                </div>

                {tree.length === 0 ? (
                  <p className="empty">{t("empty.noBranches")}</p>
                ) : (
                  <BranchTree
                    nodes={tree}
                    activeId={activeNodeId}
                    onSelect={setActiveNodeId}
                    onToggle={(node) => void patchNode(node.id, { isCollapsed: !node.isCollapsed })}
                  />
                )}
              </section>

              <section className="detail">
                {!activeNode ? (
                  <p className="empty">{t("empty.pickBranch")}</p>
                ) : (
                  <>
                    <label className="field">
                      <span>{t("detail.coreIdea")}</span>
                      <input
                        value={activeNode.title}
                        onChange={(event) =>
                          void patchNode(activeNode.id, { title: event.target.value })
                        }
                      />
                    </label>

                    <label className="field grow">
                      <span>{t("detail.explanation")}</span>
                      <textarea
                        value={activeNode.body}
                        placeholder={t("detail.explanationPlaceholder")}
                        onChange={(event) =>
                          void patchNode(activeNode.id, { body: event.target.value })
                        }
                      />
                    </label>

                    <div className="detail-foot">
                      <label className="field color">
                        <span>{t("detail.color")}</span>
                        <input
                          type="color"
                          value={activeNode.color ?? "#7c9cff"}
                          onChange={(event) =>
                            void patchNode(activeNode.id, { color: event.target.value })
                          }
                        />
                      </label>

                      <button
                        className="danger"
                        onClick={async () => {
                          const label = activeNode.title || t("node.untitled");
                          const question = t("confirm.deleteBranch").replace("{title}", label);
                          // Dialog native, bukan window.confirm: sama di semua
                          // sistem operasi dan tidak bisa diblokir oleh WebView.
                          const approved = await confirm(question, {
                            title: t("confirm.deleteBranchTitle"),
                            kind: "warning",
                          });
                          if (approved) void removeNode(activeNode.id);
                        }}
                      >
                        {t("detail.delete")}
                      </button>
                    </div>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
