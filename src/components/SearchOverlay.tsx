import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

/**
 * Pencarian (Ctrl+K).
 *
 * Mencari di seluruh peta sekaligus — judul, isi penjelasan, dan tag.
 */
export function SearchOverlay({ onClose }: { onClose: () => void }) {
  const ws = useWorkspace();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => (query.trim() ? ws.search(query) : []), [query, ws]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const open = (position: number) => {
    const hit = results[position];
    if (!hit) return;
    ws.openHit(hit);
    onClose();
  };

  return (
    <div
      className="overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="searchbox">
        <input
          className="q"
          ref={inputRef}
          placeholder={t("search.placeholder")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIndex((current) => Math.min(results.length - 1, current + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setIndex((current) => Math.max(0, current - 1));
            } else if (event.key === "Enter") {
              event.preventDefault();
              open(index);
            }
          }}
        />

        <div className="results">
          {query.trim() && results.length === 0 && (
            <p className="empty" style={{ padding: 22 }}>
              {t("search.empty")}
            </p>
          )}
          {results.map((hit, position) => (
            <button
              key={`${hit.nodeId}-${position}`}
              className="res"
              style={position === index ? { background: "#fbf7f1" } : undefined}
              onMouseEnter={() => setIndex(position)}
              onClick={() => open(position)}
            >
              <span className="r1">
                <Mark text={hit.nodeTitle} query={query} />
              </span>
              <span className="r2">
                {hit.mapTitle} · {t("search.in")} {t(WHERE[hit.matchedIn])} —{" "}
                <Mark text={hit.snippet || "—"} query={query} />
              </span>
            </button>
          ))}
        </div>

        <div className="search-foot">
          <span>{t("search.hint")}</span>
        </div>
      </div>
    </div>
  );
}

/** Menebalkan bagian teks yang cocok dengan kata kunci. */
function Mark({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;

  const parts = text.split(new RegExp(`(${escapeRegExp(needle)})`, "gi"));
  return (
    <>
      {parts.map((part, position) =>
        part.toLowerCase() === needle.toLowerCase() ? (
          <mark key={position}>{part}</mark>
        ) : (
          <span key={position}>{part}</span>
        ),
      )}
    </>
  );
}

/** Di mana kata kuncinya ditemukan — judul, penjelasan, atau tag. */
const WHERE = {
  title: "search.inTitle",
  body: "search.inBody",
  tag: "search.inTag",
} as const;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
