import { useState } from "react";
import { childrenOf } from "@/data/layout";
import type { IdeaNode } from "@/data/types";
import { toPlainText } from "@/lib/richText";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

/**
 * Tampilan pohon — daftar cabang yang bisa dilipat dan diurutkan.
 *
 * Menarik satu baris ke baris lain berarti memindahkannya menjadi ANAK dari
 * baris tujuan. Penjaga lingkaran (tidak boleh memindahkan cabang ke dalam
 * keturunannya sendiri) ada di `repo.moveNode`, bukan di sini.
 */
export function Outline() {
  const ws = useWorkspace();
  const { t } = useI18n();
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  if (ws.activeNodes.length === 0) {
    return (
      <div className="outline">
        <p className="outline-hint">{t("outline.hint")}</p>
        <p className="empty">{t("empty.noBranches")}</p>
      </div>
    );
  }

  return (
    <div className="outline">
      <p className="outline-hint">{t("outline.hint")}</p>
      <ul className="tree">
        {roots(ws.activeNodes).map((node) => (
          <Row
            key={node.id}
            node={node}
            depth={0}
            dragged={dragged}
            over={over}
            setDragged={setDragged}
            setOver={setOver}
          />
        ))}
      </ul>
    </div>
  );
}

function Row({
  node,
  depth,
  dragged,
  over,
  setDragged,
  setOver,
}: {
  node: IdeaNode;
  depth: number;
  dragged: string | null;
  over: string | null;
  setDragged: (id: string | null) => void;
  setOver: (id: string | null) => void;
}) {
  const ws = useWorkspace();
  const { t } = useI18n();
  const kids = childrenOf(ws.activeNodes, node.id);
  const preview = toPlainText(node.body).slice(0, 46);

  return (
    <li>
      <div
        className={
          "row" + (ws.activeNodeId === node.id ? " sel" : "") + (over === node.id ? " over" : "")
        }
        data-row={node.id}
        draggable
        style={{ paddingLeft: 8 + depth * 17 }}
        onDragStart={(event) => {
          setDragged(node.id);
          event.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => {
          setDragged(null);
          setOver(null);
        }}
        onDragOver={(event) => {
          if (!dragged || dragged === node.id) return;
          event.preventDefault();
          setOver(node.id);
        }}
        onDragLeave={() => {
          if (over === node.id) setOver(null);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setOver(null);
          if (!dragged || dragged === node.id) return;
          ws.moveNode(dragged, node.id);
          setDragged(null);
        }}
      >
        <button
          className="tw"
          title={node.isCollapsed ? t("node.showKids") : t("node.hideKids")}
          onClick={() => {
            if (kids.length) ws.updateNode(node.id, { isCollapsed: !node.isCollapsed });
          }}
        >
          {kids.length ? (node.isCollapsed ? "\u25b8" : "\u25be") : "·"}
        </button>
        <span className="dot" style={{ background: node.color ?? "#8a857e" }} />
        <button className="rt" onClick={() => ws.selectNode(node.id)}>
          {node.title || t("node.untitled")}
        </button>
        {preview && <span className="preview">{preview}…</span>}
        <span className="ord">
          <button title={t("outline.up")} onClick={() => ws.reorderNode(node.id, -1)}>
            ↑
          </button>
          <button title={t("outline.down")} onClick={() => ws.reorderNode(node.id, 1)}>
            ↓
          </button>
        </span>
      </div>

      {kids.length > 0 && !node.isCollapsed && (
        <ul>
          {kids.map((child) => (
            <Row
              key={child.id}
              node={child}
              depth={depth + 1}
              dragged={dragged}
              over={over}
              setDragged={setDragged}
              setOver={setOver}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Cabang yatim tetap muncul di akar, sama seperti di kanvas. */
function roots(nodes: IdeaNode[]): IdeaNode[] {
  const ids = new Set(nodes.map((node) => node.id));
  return nodes
    .filter((node) => !node.parentId || !ids.has(node.parentId))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
