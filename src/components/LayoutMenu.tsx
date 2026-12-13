import { useEffect, useId, useRef, useState } from "react";
import { IconMore } from "@/components/Icons";
import type { Arrangement } from "@/data/layout";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

const DIRECTIONS: Array<{ id: Arrangement; key: "canvas.dirRight" | "canvas.dirLeft" | "canvas.dirDown" | "canvas.dirUp" | "canvas.dirTwoH" | "canvas.dirTwoV" }> = [
  { id: "right", key: "canvas.dirRight" },
  { id: "left", key: "canvas.dirLeft" },
  { id: "down", key: "canvas.dirDown" },
  { id: "up", key: "canvas.dirUp" },
  { id: "twoH", key: "canvas.dirTwoH" },
  { id: "twoV", key: "canvas.dirTwoV" },
];

/**
 * Menu "..." di kaki kanvas: susun dari awal (enam arah) dan sakelar Otomatis.
 * Bisa dipakai keyboard: Enter/Spasi membuka, panah bergerak, Escape menutup.
 */
export function LayoutMenu() {
  const { t } = useI18n();
  const ws = useWorkspace();
  const [open, setOpen] = useState(false);
  const [directionsOpen, setDirectionsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // Dibuka: fokus pindah ke item pertama, supaya bisa langsung pakai panah.
  useEffect(() => {
    if (open) focusItems(popRef.current)[0]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Tutup saat klik di luar menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function focusItems(scope: HTMLElement | null) {
    return Array.from(scope?.querySelectorAll<HTMLButtonElement>('[role="menuitem"],[role="switch"]') ?? []);
  }

  function close(restoreFocus: boolean) {
    setOpen(false);
    setDirectionsOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }


  function onMenuKey(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = focusItems(event.currentTarget);
    if (items.length === 0) return;
    event.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
    items[next]?.focus();
  }

  // "Rapikan cabang ini" hanya aktif bila ada kartu terpilih yang punya anak.
  const branchHasKids = !!ws.activeNodeId && ws.activeNodes.some((node) => node.parentId === ws.activeNodeId);

  return (
    <div className="layout-menu" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        data-act="layout-menu"
        aria-label={t("canvas.more")}
        title={t("canvas.more")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setOpen((value) => !value);
          setDirectionsOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <IconMore />
      </button>
      {open && (
        <div
          id={menuId}
          className="layout-pop"
          role="menu"
          aria-label={t("canvas.more")}
          onKeyDown={onMenuKey}
          ref={popRef}
        >
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={directionsOpen}
            className="layout-item"
            onClick={() => setDirectionsOpen((value) => !value)}
          >
            {t("canvas.fromScratch")}
          </button>
          {directionsOpen && (
            <div className="layout-sub" role="menu" aria-label={t("canvas.fromScratch")}>
              {DIRECTIONS.map((direction) => (
                <button
                  key={direction.id}
                  type="button"
                  role="menuitem"
                  className="layout-item"
                  onClick={() => {
                    close(true);
                    ws.arrangeFrom(direction.id);
                  }}
                >
                  {t(direction.key)}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            role="menuitem"
            className="layout-item"
            disabled={!branchHasKids}
            aria-disabled={!branchHasKids}
            onClick={() => {
              close(true);
              ws.tidyBranch();
            }}
          >
            {t("canvas.tidyBranch")}
          </button>
          <div className="layout-sep" role="separator" />
          <button
            type="button"
            role="switch"
            aria-checked={ws.autoArrange}
            aria-describedby={`${menuId}-auto`}
            className="layout-item layout-switch"
            onClick={() => ws.setAutoArrange(!ws.autoArrange)}
          >
            <span>{t("canvas.auto")}</span>
            <span className={ws.autoArrange ? "layout-track on" : "layout-track"} aria-hidden="true" />
          </button>
          <p id={`${menuId}-auto`} className="layout-help">
            {t("canvas.autoHelp")}
          </p>
        </div>
      )}
    </div>
  );
}
