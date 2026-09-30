/**
 * Kamus teks antarmuka.
 *
 * Tiga pilihan, dan ketiganya benar-benar berbeda:
 *
 *   id   — kalimat dan label berbahasa Indonesia sepenuhnya ("Semua Peta").
 *   mix  — kalimat Indonesia, istilah teknis tetap Inggris ("Semua Map",
 *          "Outline", "Tags"). Ini yang paling sering dipakai orang yang bekerja
 *          dengan perangkat lunak berbahasa Inggris, dan ini default-nya.
 *   en   — seluruhnya bahasa Inggris.
 *
 * Cara menambah teks baru: tambahkan kunci di `en` lebih dulu. TypeScript akan
 * langsung menandai `id` dan `mix` sebagai tidak lengkap — jadi tidak akan ada
 * label yang tertinggal tanpa terjemahan tanpa kamu sadari.
 */

export type Lang = "id" | "mix" | "en";

export const LANGS: Lang[] = ["id", "mix", "en"];

export const en = {
  "boot.loading": "Preparing your workspace…",
  "boot.errorTitle": "branch could not open",
  "boot.errorHint": "Copy the message above — the first line is usually the cause.",

  "nav.allMaps": "All Maps",
  "nav.favorites": "Favorites",
  "nav.archive": "Archive",
  "nav.settings": "Settings",
  "nav.newMap": "+ New Map",

  "empty.noMaps": "Nothing here yet.",
  "empty.noBranches": "This map is still empty.",
  "empty.pickBranch": "Pick a branch to read and edit its explanation.",
  "empty.pickMapTitle": "Pick or create a map",
  "empty.pickMapBody":
    "Every map is one canvas of ideas: a single central idea with branches beneath it.",

  "map.untitled": "Untitled Map",
  "node.newBranch": "New Branch",
  "node.centralIdea": "Central Idea",
  "node.untitled": "Untitled branch",

  "head.newCentral": "+ Central Idea",
  "head.favorite": "☆ Favorite",
  "head.favorited": "★ Favorite",
  "head.archive": "Archive",
  "head.restore": "Restore",
  "head.duplicate": "Duplicate",

  "pane.outline": "Outline",
  "pane.addBranch": "+ Branch",

  "detail.coreIdea": "Core idea",
  "detail.explanation": "Full explanation",
  "detail.explanationPlaceholder": "Write the whole thought out here…",
  "detail.color": "Color",
  "detail.delete": "Delete branch",

  "confirm.deleteBranchTitle": "Delete branch",
  "confirm.deleteBranch":
    'Delete "{title}" along with every branch underneath it? This cannot be undone.',

  "badge.sample": "sample",

  "settings.title": "Settings",
  "settings.subtitle": "Preferences and where your ideas are kept.",
  "settings.language": "Language",
  "settings.languageHelp":
    "Mixed keeps Indonesian sentences while leaving technical terms in English.",
  "settings.langId": "Indonesia",
  "settings.langMix": "Mixed",
  "settings.langEn": "English",
  "settings.data": "Your data",
  "settings.dbPath": "Database file",
  "settings.stats": "Contents",
  "settings.statMaps": "maps",
  "settings.statNodes": "branches",
  "settings.statTags": "tags",
  "settings.samples": "Sample data",
  "settings.samplesHelp":
    "The sample maps are here to show what the app can do. Remove them whenever you are ready.",
  "settings.removeSamples": "Remove sample maps",
  "settings.reseedSamples": "Restore sample maps",
  "settings.removed": "{count} sample maps removed.",
  "settings.restored": "{count} sample maps restored.",
  "settings.aboutTitle": "About",
  "settings.aboutBody":
    "branch keeps everything on this laptop. Nothing is uploaded anywhere, and the app works without an internet connection.",
} as const;

export type StringKey = keyof typeof en;

export const id: Record<StringKey, string> = {
  "boot.loading": "Menyiapkan ruang kerja…",
  "boot.errorTitle": "branch tidak bisa dibuka",
  "boot.errorHint": "Salin pesan di atas — biasanya penyebabnya ada di baris pertama.",

  "nav.allMaps": "Semua Peta",
  "nav.favorites": "Favorit",
  "nav.archive": "Arsip",
  "nav.settings": "Pengaturan",
  "nav.newMap": "+ Peta Baru",

  "empty.noMaps": "Belum ada apa pun di sini.",
  "empty.noBranches": "Peta ini masih kosong.",
  "empty.pickBranch": "Pilih satu cabang untuk membaca dan menyunting penjelasannya.",
  "empty.pickMapTitle": "Pilih atau buat peta",
  "empty.pickMapBody":
    "Setiap peta adalah satu kanvas ide: satu ide pusat dengan cabang-cabang di bawahnya.",

  "map.untitled": "Peta Tanpa Judul",
  "node.newBranch": "Cabang Baru",
  "node.centralIdea": "Ide Pusat",
  "node.untitled": "Cabang tanpa judul",

  "head.newCentral": "+ Ide Pusat",
  "head.favorite": "☆ Favorit",
  "head.favorited": "★ Favorit",
  "head.archive": "Arsipkan",
  "head.restore": "Kembalikan",
  "head.duplicate": "Duplikat",

  "pane.outline": "Kerangka",
  "pane.addBranch": "+ Cabang",

  "detail.coreIdea": "Inti ide",
  "detail.explanation": "Penjelasan lengkap",
  "detail.explanationPlaceholder": "Tulis seluruh gagasannya di sini…",
  "detail.color": "Warna",
  "detail.delete": "Hapus cabang",

  "confirm.deleteBranchTitle": "Hapus cabang",
  "confirm.deleteBranch":
    'Hapus "{title}" beserta seluruh cabang di bawahnya? Tindakan ini tidak bisa dibatalkan.',

  "badge.sample": "contoh",

  "settings.title": "Pengaturan",
  "settings.subtitle": "Preferensi dan tempat idemu disimpan.",
  "settings.language": "Bahasa",
  "settings.languageHelp":
    "Campuran memakai kalimat Indonesia dengan istilah teknis tetap Inggris.",
  "settings.langId": "Indonesia",
  "settings.langMix": "Campuran",
  "settings.langEn": "Inggris",
  "settings.data": "Datamu",
  "settings.dbPath": "Berkas database",
  "settings.stats": "Isi",
  "settings.statMaps": "peta",
  "settings.statNodes": "cabang",
  "settings.statTags": "tag",
  "settings.samples": "Data contoh",
  "settings.samplesHelp":
    "Peta contoh ada di sini untuk menunjukkan apa yang bisa dilakukan aplikasi. Hapus kapan saja kamu siap.",
  "settings.removeSamples": "Hapus peta contoh",
  "settings.reseedSamples": "Kembalikan peta contoh",
  "settings.removed": "{count} peta contoh dihapus.",
  "settings.restored": "{count} peta contoh dipulihkan.",
  "settings.aboutTitle": "Tentang",
  "settings.aboutBody":
    "branch menyimpan semuanya di laptop ini. Tidak ada yang dikirim ke mana pun, dan aplikasi tetap bekerja tanpa koneksi internet.",
};

/**
 * Kunci yang tetap berbahasa Inggris di mode Campuran.
 * Inilah yang membuat "Campuran" punya arti — tanpa daftar ini, mode itu hanya
 * duplikat dari mode Indonesia.
 */
const TECHNICAL: ReadonlySet<StringKey> = new Set<StringKey>([
  "nav.allMaps",
  "nav.newMap",
  "node.newBranch",
  "node.centralIdea",
  "pane.outline",
  "pane.addBranch",
  "settings.title",
  "settings.subtitle",
  "settings.stats",
  "settings.statMaps",
  "settings.statNodes",
  "settings.statTags",
  "settings.dbPath",
  "settings.samples",
  "settings.removeSamples",
  "settings.reseedSamples",
  "detail.coreIdea",
]);

export const mix: Record<StringKey, string> = Object.fromEntries(
  (Object.keys(en) as StringKey[]).map((key) => [key, TECHNICAL.has(key) ? en[key] : id[key]]),
) as Record<StringKey, string>;

const DICTIONARIES: Record<Lang, Record<StringKey, string>> = { id, mix, en };

export function dictionary(lang: Lang): Record<StringKey, string> {
  return DICTIONARIES[lang] ?? DICTIONARIES.mix;
}

export function isLang(value: string | null): value is Lang {
  return value === "id" || value === "mix" || value === "en";
}
