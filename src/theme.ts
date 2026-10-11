import { createContext, useContext } from "react";

/**
 * Konteks tema terang/gelap.
 *
 * Pilihan disimpan di tabel `settings` (kunci "theme") dan diterapkan sebagai
 * atribut `data-theme` pada <html>. Semua warna di styles.css membaca variabel
 * CSS, jadi cukup mengganti atribut itu — komponen tidak perlu tahu.
 */
export type Theme = "light" | "dark";

export const THEMES: readonly Theme[] = ["light", "dark"];

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

export type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

export const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  setTheme: () => undefined,
});

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
