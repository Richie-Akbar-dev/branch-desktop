import type { MouseEvent as ReactMouseEvent } from "react";

/**
 * Mencegah seleksi teks bawaan browser saat tetikus ditekan di kanvas.
 *
 * `user-select: none` di CSS tidak selalu cukup di WebView (Tauri di Windows):
 * teks kartu tetap bisa terseleksi biru saat kartu atau latar diseret.
 * `preventDefault()` pada mousedown menghentikan seleksi di sumbernya.
 * Input dan area yang bisa diedit dikecualikan supaya tetap bisa dipakai.
 */
export function blockNativeSelection(event: ReactMouseEvent) {
  const target = event.target as HTMLElement;
  if (target.closest("input, textarea, [contenteditable='true']")) return;
  event.preventDefault();
  window.getSelection()?.removeAllRanges();
}
