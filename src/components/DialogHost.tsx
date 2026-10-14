import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

/**
 * Semua dialog aplikasi.
 *
 * Sengaja TIDAK memakai `window.confirm()` / `window.prompt()`. Di dalam WebView
 * Tauri keduanya bisa diblokir, dan hasilnya berbeda-beda antar sistem operasi.
 * Dialog di dalam halaman juga lebih enak dipakai karena bisa memuat teks panjang.
 */
export function DialogHost() {
  const { dialog, closeDialog } = useWorkspace();
  const { t } = useI18n();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (dialog?.kind === "prompt") {
      setText(dialog.value);
      // Kursor langsung siap di kotak isian, dan isinya tersorot.
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDialog();
        return;
      }
      if (event.key !== "Enter" || dialog.kind !== "prompt") return;
      const { onOk } = dialog;
      closeDialog();
      onOk(text);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!dialog) return null;

  return (
    <div
      className="dialog"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <div className="box">
        {dialog.kind === "confirm" && (
          <>
            <h4>{dialog.title}</h4>
            <p>{dialog.message}</p>
            <div className="row">
              <button onClick={closeDialog}>{t("dialog.cancel")}</button>
              <button
                className="danger"
                onClick={() => {
                  closeDialog();
                  dialog.onYes();
                }}
                autoFocus
              >
                {dialog.confirmLabel ?? t("dialog.delete")}
              </button>
            </div>
          </>
        )}

        {dialog.kind === "prompt" && (
          <>
            <h4>{dialog.title}</h4>
            <input
              ref={inputRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <div className="row">
              <button onClick={closeDialog}>{t("dialog.cancel")}</button>
              <button
                className="primary"
                onClick={() => {
                  closeDialog();
                  dialog.onOk(text);
                }}
              >
                {t("dialog.save")}
              </button>
            </div>
          </>
        )}

        {dialog.kind === "choose" && (
          <>
            <h4>{dialog.title}</h4>
            <div className="choose">
              {dialog.options.map((option) => (
                <button
                  key={option.id || "root"}
                  onClick={() => {
                    closeDialog();
                    dialog.onOk(option.id);
                  }}
                >
                  <span className="sw" style={{ background: option.color }} />
                  {option.label}
                </button>
              ))}
            </div>
            <div className="row">
              <button onClick={closeDialog}>{t("dialog.cancel")}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
