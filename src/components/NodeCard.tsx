import { blockNativeSelection } from "@/lib/nativeSelection";
import { memo } from "react";
import { useI18n } from "@/i18n";
import { toPlainText } from "@/lib/richText";
import type { IdeaNode } from "@/data/types";

/**
 * Satu kartu cabang di kanvas.
 *
 * Ukurannya tetap 212px (lihat `--card-w` di CSS) dan tidak ikut mengecil kalau
 * penjelasannya panjang — teks yang menyesuaikan diri, bukan kotaknya.
 *
 * Tiga tombol di dalam kartu, dan bedanya penting:
 *   ▾ / ▸  (`data-act="body"`) menyembunyikan PENJELASAN di dalam kartu ini,
 *          judulnya tetap terlihat dan cabang di bawahnya tidak disentuh;
 *   ⊟ / ⊞  (`data-act="kids"`) menyembunyikan CABANG di bawah kartu ini;
 *   +      (`data-act="add"`)  menambah cabang baru tepat di bawah kartu ini.
 */
export const NodeCard = memo(function NodeCard({
  node,
  selected,
  kids,
  onGrab,
  onSelect,
  onContext,
  onToggleBody,
  onToggleKids,
  onAdd,
}: {
  node: IdeaNode;
  selected: boolean;
  kids: number;
  onGrab: (event: React.MouseEvent, element: HTMLDivElement | null) => void;
  onSelect: () => void;
  /** Klik kanan: menu kartu (mis. Rapikan cabang ini). */
  onContext: (event: React.MouseEvent) => void;
  onToggleBody: () => void;
  onToggleKids: () => void;
  onAdd: () => void;
}) {
  const { t } = useI18n();
  const text = toPlainText(node.body);
  const hasBody = text.length > 0;
  const hidden = node.bodyHidden && hasBody;

  return (
    <div
      className={
        "node" + (selected ? " sel" : "") + (hidden ? " nobody" : "") + (node.isCollapsed ? " collapsed" : "")
      }
      data-node={node.id}
      style={{ left: node.x, top: node.y, "--c": node.color ?? "#5c605c" } as React.CSSProperties}
      onMouseDown={(event) => {
        // Menggeser kartu dimulai di sini; tombol di dalamnya dikecualikan
        // supaya menekan tombol tidak ikut menggeser kartu.
        if (event.button !== 0 || (event.target as HTMLElement).closest("[data-act]")) return;
        blockNativeSelection(event);
        onGrab(event, event.currentTarget);
        event.stopPropagation();
      }}
      onClick={(event) => {
        const act = (event.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
        if (!act) {
          onSelect();
          return;
        }
        event.stopPropagation();
        if (act.dataset.act === "body") onToggleBody();
        else if (act.dataset.act === "kids") onToggleKids();
        else if (act.dataset.act === "add") onAdd();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onContext(event);
      }}
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).closest("[data-act]")) return;
        onToggleKids();
      }}
    >
      <div className="tools">
        {hasBody && (
          <button
            data-act="body"
            title={node.bodyHidden ? t("node.showBody") : t("node.hideBody")}
          >
            {node.bodyHidden ? "\u25b8" : "\u25be"}
          </button>
        )}
        {kids > 0 && (
          <button data-act="kids" className="kids" title={node.isCollapsed ? t("node.showKids") : t("node.hideKids")}>
            {node.isCollapsed ? "\u229e" : "\u229f"}
            <i>{kids}</i>
          </button>
        )}
        <button data-act="add" title={t("pane.addBranch")}>
          +
        </button>
      </div>

      <div className="row1">
        <span className="t">{node.title || t("node.untitled")}</span>
      </div>

      {hasBody && <div className="b">{text}</div>}
    </div>
  );
});
