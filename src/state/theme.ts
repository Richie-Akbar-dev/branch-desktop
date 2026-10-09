import { createContext, useContext } from "react";

/**
 * Preferensi tema:
 *   system — ikuti tampilan Windows (bawaan)
 *   light  — selalu cerah
 *   dark   — selalu gelap
 *
 * Pilihan disimpan ke database oleh App.tsx; selama "system" yang aktif,
 * aplikasi terus mendengarkan perubahan tampilan OS.
 */
export type ThemePref = "system" | "light" | "dark";

export function isThemePref(value: string | null): value is ThemePref {
  return value === "system" || value === "light" || value === "dark";
}

/** Menempelkan tema yang sudah diputuskan ke <html data-theme=...>. */
export function applyTheme(pref: ThemePref) {
  const resolved =
    pref === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : pref;
  document.documentElement.dataset.theme = resolved;
}

export const ThemeContext = createContext<{ pref: ThemePref; setPref: (pref: ThemePref) => void }>({
  pref: "system",
  setPref: () => undefined,
});

export function useTheme() {
  return useContext(ThemeContext);
}
