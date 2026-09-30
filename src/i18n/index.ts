import { createContext, useContext } from "react";
import { dictionary, type Lang, type StringKey } from "./strings";

/**
 * Konteks bahasa.
 *
 * Komponen tidak pernah mengimpor kamus secara langsung — mereka memanggil `t()`
 * dari `useI18n()`. Jadi menambahkan bahasa ketiga nanti (misalnya Jawa, atau
 * bahasa Spanyol) hanya berarti menambah satu kamus, bukan menyentuh komponen.
 */
export type I18n = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Terjemahan satu kunci. */
  t: (key: StringKey) => string;
  /** Terjemahan dengan pengganti, mis. t("settings.removed", { count: 3 }). */
  tf: (key: StringKey, values: Record<string, string | number>) => string;
};

function build(lang: Lang, setLang: (lang: Lang) => void): I18n {
  const table = dictionary(lang);
  return {
    lang,
    setLang,
    t: (key) => table[key] ?? key,
    tf: (key, values) =>
      Object.entries(values).reduce(
        (text, [name, value]) => text.replace(`{${name}}`, String(value)),
        table[key] ?? key,
      ),
  };
}

/** Nilai cadangan supaya `useI18n()` tetap aman di luar provider (mis. di test). */
export const I18nContext = createContext<I18n>(build("mix", () => undefined));

export function useI18n(): I18n {
  return useContext(I18nContext);
}

export { build as buildI18n };
export { isLang, LANGS } from "./strings";
export type { Lang, StringKey };
