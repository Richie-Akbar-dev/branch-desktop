import { useI18n } from "@/i18n";
import type { NodeTree } from "@/data/types";

/**
 * Satu baris cabang di outline, beserta anak-anaknya.
 *
 * Yang perlu diperhatikan: lebar indentasi dihitung dari `depth`, bukan dari
 * padding bertingkat. Keduanya terlihat sama, tapi versi ini membuat setiap
 * tingkat menjorok dengan jumlah yang sama persis di kedalaman berapa pun.
 */
export function BranchTree({
  nodes,
  depth = 0,
  activeId,
  onSelect,
  onToggle,
}: {
  nodes: NodeTree[];
  depth?: number;
  activeId: string | null;
  onSelect: (id: string) => void;
  onToggle: (node: NodeTree) => void;
}) {
  const { t } = useI18n();

  return (
    <ul className="tree">
      {nodes.map((node) => {
        const hasChildren = node.children.length > 0;

        return (
          <li key={node.id}>
            <div
              className={node.id === activeId ? "branch active" : "branch"}
              style={{ paddingLeft: 8 + depth * 16 }}
            >
              <button
                className="twist"
                onClick={() => onToggle(node)}
                disabled={!hasChildren}
                aria-label={node.isCollapsed ? "expand" : "collapse"}
              >
                {hasChildren ? (node.isCollapsed ? "▸" : "▾") : "·"}
              </button>

              <span
                className="dot"
                style={{ background: node.color ?? "#8b8b8b" }}
                aria-hidden="true"
              />

              <button
                className="branch-title"
                onClick={() => onSelect(node.id)}
                title={node.title}
              >
                {node.title || t("node.untitled")}
              </button>
            </div>

            {!node.isCollapsed && hasChildren && (
              <BranchTree
                nodes={node.children}
                depth={depth + 1}
                activeId={activeId}
                onSelect={onSelect}
                onToggle={onToggle}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
