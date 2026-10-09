/**
 * Kamus teks antarmuka.
 *
 * Dua pilihan bahasa:
 *   id — seluruhnya bahasa Indonesia (bawaan).
 *   en — seluruhnya bahasa Inggris.
 *
 * Cara menambah teks: tambahkan kunci di `en` LEBIH DULU. TypeScript akan
 * langsung menandai `id` sebagai tidak lengkap, jadi tidak mungkin ada label
 * yang tertinggal tanpa terjemahan tanpa kamu sadari.
 */

export type Lang = "id" | "en";

export const LANGS: Lang[] = ["id", "en"];

export const en = {
  "nav.allMaps": "All Maps", "nav.settings": "Settings", "nav.newMap": "+ New Map",
  "empty.noBranches": "This map is still empty.",
  "mode.canvas": "Canvas", "mode.outline": "Outline",
  "head.fit": "Fit",
  "pane.addBranch": "+ Branch",
  "detail.coreIdea": "Core idea", "detail.explanation": "Full explanation",
  "detail.placeholder": "Write the whole thought out here…", "detail.color": "Color", "detail.tags": "Tags",
  "detail.delete": "Delete branch", "detail.pick": "Pick a branch to read and edit its explanation.",
  "detail.parent": "Parent", "detail.root": "central idea",
  "detail.removeTag": "Remove tag",
  "rt.bold": "Bold", "rt.italic": "Italic", "rt.ul": "Bullet list", "rt.ol": "Numbered list",
  "rt.link": "Link", "rt.clear": "Clear formatting",
  "search.placeholder": "Search every title, explanation and tag…",
  "search.empty": "No matches.", "search.hint": "↑↓ to move · Enter to open · Esc to close",
  "search.in": "in", "search.inTitle": "title", "search.inBody": "explanation", "search.inTag": "tag",
  "outline.up": "Move up", "outline.down": "Move down",
  "outline.hint": "Drag a branch onto another to move it. Use ↑↓ to reorder.",
  "settings.title": "Settings", "settings.sub": "Preferences and where your ideas are kept.",
  "settings.language": "Language",
  "settings.languageHelp": "The language applies to the whole interface and is saved automatically.",
  "settings.langId": "Indonesia", "settings.langEn": "English",
  "settings.theme": "Theme",
  "settings.themeSystem": "Follow system", "settings.themeLight": "Light", "settings.themeDark": "Dark",
  "settings.themeHelp": "Follow system uses your Windows appearance. Pick Light or Dark to decide yourself.",
  "settings.data": "Your data", "settings.dbPath": "Database file", "settings.stats": "Contents",
  "settings.maps": "maps", "settings.nodes": "branches", "settings.tags": "tags",
  "settings.about": "About",
  "settings.aboutBody": "branch keeps everything on this laptop. Nothing is uploaded anywhere, and the app works without an internet connection.",
  "settings.offline": "Works offline",
  "lib.searchPlaceholder": "Search maps and folders…",
  "lib.sortName": "Name", "lib.sortUpdated": "Last changed",
  "lib.mapMeta": "{n} branches",
  "lib.status": "{f} folders · {m} maps",
  "lib.empty": "This folder is empty. Create a map, or drag one in here.",
  "lib.back": "All Maps", "lib.dragHint": "Drag a map onto a folder tab to move it",
  "lib.folderName": "Folder name", "lib.newFolder": "+ Folder",
  "menu.open": "Open", "menu.rename": "Rename", "menu.duplicate": "Duplicate",
  "menu.move": "Move to folder…", "menu.pin": "📌 Pin to top", "menu.unpin": "📌 Unpin",
  "menu.delete": "Delete",
  "dialog.save": "Save", "dialog.cancel": "Cancel", "dialog.moveTitle": "Move to folder",
  "dialog.rootLabel": "All Maps (no folder)",
  "dialog.linkTitle": "Add a link", "dialog.linkBad": "Enter an address starting with http.",
  "toast.renamed": "Renamed", "toast.moved": "Moved", "toast.folderNew": "Folder created",
  "toast.folderDeleted": "Folder deleted · Press Ctrl+Z to undo",
  "toast.mapDeleted": "Map deleted · Press Ctrl+Z to undo",
  "toast.deleted": "Branch deleted · Press Ctrl+Z to undo",
  "toast.undone": "Deletion undone", "toast.nothingUndo": "Nothing to undo",
  "toast.newMap": "New map created", "toast.duplicated": "Map duplicated",
  "toast.branch": "Branch added", "toast.noRoot": "Add a central idea first",
  "toast.cycle": "A branch cannot be moved into its own descendant.",
  "toast.pinned": "Map pinned to top", "toast.unpinned": "Map unpinned",
  "toast.lang": "Language changed",
  "toast.saveError": "Failed to save changes", "toast.allSaved": "All changes saved",
  "boot.loading": "Getting your database ready…",
  "boot.errorTitle": "branch could not start",
  "boot.errorHint": "Close the app and open it again. If it keeps happening, the database file may need to be removed from the path shown in Settings.",
  "map.titleLabel": "Map title",
  "map.untitled": "Untitled Map", "map.copySuffix": "(copy)",
  "node.untitled": "Untitled branch", "node.centralIdea": "Central Idea",
  "node.newBranch": "New Branch", "node.count": "{n} branches",
  "node.hideBody": "Hide description", "node.showBody": "Show description",
  "node.hideKids": "Hide branches", "node.showKids": "Show branches",
  "canvas.hint": "Drag a card to move it · drag the background to pan · scroll or Ctrl +/− to zoom · double-click a card to hide its branches",
  "canvas.saving": "Saving…", "canvas.saved": "Saved", "canvas.saveError": "Save failed",
  "date.today": "Today", "date.yesterday": "Yesterday",
} as const;

export type StringKey = keyof typeof en;

export const id: Record<StringKey, string> = {
  "nav.allMaps": "Semua Peta", "nav.settings": "Pengaturan", "nav.newMap": "+ Peta Baru",
  "empty.noBranches": "Peta ini masih kosong.",
  "mode.canvas": "Kanvas", "mode.outline": "Kerangka",
  "head.fit": "Rapikan",
  "pane.addBranch": "+ Cabang",
  "detail.coreIdea": "Inti ide", "detail.explanation": "Penjelasan lengkap",
  "detail.placeholder": "Tulis seluruh gagasannya di sini…", "detail.color": "Warna", "detail.tags": "Tag",
  "detail.delete": "Hapus cabang", "detail.pick": "Pilih satu cabang untuk membaca dan menyunting penjelasannya.",
  "detail.parent": "Induk", "detail.root": "ide pusat",
  "detail.removeTag": "Hapus tag",
  "rt.bold": "Tebal", "rt.italic": "Miring", "rt.ul": "Daftar butir", "rt.ol": "Daftar nomor",
  "rt.link": "Tautan", "rt.clear": "Hapus format",
  "search.placeholder": "Cari di semua judul, penjelasan, dan tag…",
  "search.empty": "Tidak ada yang cocok.", "search.hint": "↑↓ pindah · Enter buka · Esc tutup",
  "search.in": "di", "search.inTitle": "judul", "search.inBody": "penjelasan", "search.inTag": "tag",
  "outline.up": "Naikkan", "outline.down": "Turunkan",
  "outline.hint": "Tarik satu cabang ke cabang lain untuk memindahkannya. Pakai ↑↓ untuk mengurutkan.",
  "settings.title": "Pengaturan", "settings.sub": "Preferensi dan tempat idemu disimpan.",
  "settings.language": "Bahasa",
  "settings.languageHelp": "Bahasa diterapkan ke seluruh antarmuka dan disimpan otomatis.",
  "settings.langId": "Indonesia", "settings.langEn": "Inggris",
  "settings.theme": "Tema",
  "settings.themeSystem": "Ikuti sistem", "settings.themeLight": "Cerah", "settings.themeDark": "Gelap",
  "settings.themeHelp": "Ikuti sistem memakai tampilan Windows kamu. Pilih Cerah atau Gelap untuk menentukan sendiri.",
  "settings.data": "Datamu", "settings.dbPath": "Berkas database", "settings.stats": "Isi",
  "settings.maps": "peta", "settings.nodes": "cabang", "settings.tags": "tag",
  "settings.about": "Tentang",
  "settings.aboutBody": "branch menyimpan semuanya di laptop ini. Tidak ada yang dikirim ke mana pun, dan aplikasi tetap bekerja tanpa koneksi internet.",
  "settings.offline": "Bekerja tanpa internet",
  "lib.searchPlaceholder": "Cari map dan folder…",
  "lib.sortName": "Nama", "lib.sortUpdated": "Terakhir diubah",
  "lib.mapMeta": "{n} cabang",
  "lib.status": "{f} folder · {m} map",
  "lib.empty": "Folder ini kosong. Buat map baru, atau tarik map ke sini.",
  "lib.back": "Semua Map", "lib.dragHint": "Tarik map ke tab folder untuk memindahkannya",
  "lib.folderName": "Nama folder", "lib.newFolder": "+ Folder",
  "menu.open": "Buka", "menu.rename": "Ganti nama", "menu.duplicate": "Duplikat",
  "menu.move": "Pindahkan ke folder…", "menu.pin": "📌 Sematkan di atas", "menu.unpin": "📌 Lepas sematan",
  "menu.delete": "Hapus",
  "dialog.save": "Simpan", "dialog.cancel": "Batal", "dialog.moveTitle": "Pindahkan ke folder",
  "dialog.rootLabel": "Semua Map (tanpa folder)",
  "dialog.linkTitle": "Tambah tautan", "dialog.linkBad": "Masukkan alamat yang diawali http.",
  "toast.renamed": "Nama diubah", "toast.moved": "Dipindahkan", "toast.folderNew": "Folder dibuat",
  "toast.folderDeleted": "Folder dihapus · Ctrl+Z untuk membatalkan",
  "toast.mapDeleted": "Map dihapus · Ctrl+Z untuk membatalkan",
  "toast.deleted": "Cabang dihapus · Ctrl+Z untuk membatalkan",
  "toast.undone": "Penghapusan dibatalkan", "toast.nothingUndo": "Tidak ada yang bisa dibatalkan",
  "toast.newMap": "Peta baru dibuat", "toast.duplicated": "Peta diduplikat",
  "toast.branch": "Cabang ditambahkan", "toast.noRoot": "Buat ide pusat dulu",
  "toast.cycle": "Cabang tidak bisa dipindahkan ke dalam cabang turunannya sendiri.",
  "toast.pinned": "Map disematkan di atas", "toast.unpinned": "Map dilepas dari atas",
  "toast.lang": "Bahasa diganti",
  "toast.saveError": "Gagal menyimpan perubahan", "toast.allSaved": "Semua perubahan tersimpan",
  "boot.loading": "Menyiapkan database…",
  "boot.errorTitle": "branch gagal dijalankan",
  "boot.errorHint": "Tutup aplikasi lalu buka lagi. Kalau tetap terjadi, berkas database mungkin perlu dihapus dari lokasi yang ditampilkan di Pengaturan.",
  "map.titleLabel": "Judul peta",
  "map.untitled": "Peta Tanpa Judul", "map.copySuffix": "(salinan)",
  "node.untitled": "Cabang tanpa judul", "node.centralIdea": "Ide Pusat",
  "node.newBranch": "Cabang Baru", "node.count": "{n} cabang",
  "node.hideBody": "Sembunyikan penjelasan", "node.showBody": "Tampilkan penjelasan",
  "node.hideKids": "Sembunyikan cabang", "node.showKids": "Tampilkan cabang",
  "canvas.hint": "Tarik kartu untuk memindahkannya · tarik latar untuk menggeser · gulir atau Ctrl +/− untuk zoom · klik ganda untuk menyembunyikan cabangnya",
  "canvas.saving": "Menyimpan…", "canvas.saved": "Tersimpan", "canvas.saveError": "Gagal menyimpan",
  "date.today": "Hari ini", "date.yesterday": "Kemarin",
};

const DICTIONARIES: Record<Lang, Record<StringKey, string>> = { id, en };

export function dictionary(lang: Lang): Record<StringKey, string> {
  return DICTIONARIES[lang] ?? DICTIONARIES.id;
}

export function isLang(value: string | null): value is Lang {
  return value === "id" || value === "en";
}
