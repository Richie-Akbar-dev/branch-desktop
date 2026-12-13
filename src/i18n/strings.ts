/**
 * Kamus teks antarmuka.
 *
 * Tiga pilihan, dan ketiganya benar-benar berbeda:
 *   id   — seluruhnya bahasa Indonesia.
 *   mix  — kalimat Indonesia, istilah teknis tetap Inggris. Ini default-nya.
 *   en   — seluruhnya bahasa Inggris.
 *
 * Cara menambah teks: tambahkan kunci di `en` LEBIH DULU. TypeScript akan
 * langsung menandai `id` dan `mix` sebagai tidak lengkap, jadi tidak mungkin
 * ada label yang tertinggal tanpa terjemahan tanpa kamu sadari.
 *
 * Isi kamus ini identik dengan yang sudah kamu setujui di prototipe HTML.
 */

export type Lang = "id" | "mix" | "en";

export const LANGS: Lang[] = ["id", "mix", "en"];

export const en = {
"nav.allMaps":"All Maps", "nav.favorites":"Favorites", "nav.tags":"Tags",
  "nav.settings":"Settings", "nav.newMap":"+ New Map",
  "side.maps":"Maps", "empty.noMaps":"Nothing here yet.", "empty.noBranches":"This map is still empty.",
  "mode.canvas":"Canvas", "mode.outline":"Outline",
  "head.newCentral":"+ Central Idea", "head.favorite":"☆ Favorite", "head.favorited":"★ Favorite",
  "head.duplicate":"Duplicate",
  "head.fit":"Fit", "head.search":"Search",
  "pane.addBranch":"+ Branch",
  "detail.coreIdea":"Core idea", "detail.explanation":"Full explanation",
  "detail.placeholder":"Write the whole thought out here…", "detail.color":"Color", "detail.tags":"Tags",
  "detail.delete":"Delete branch", "detail.pick":"Pick a branch to read and edit its explanation.",
  "detail.parent":"Parent", "detail.root":"central idea", "detail.noParent":"-",
  "rt.bold":"Bold", "rt.italic":"Italic", "rt.ul":"Bullet list", "rt.ol":"Numbered list",
  "rt.link":"Link", "rt.clear":"Clear formatting",
  "search.placeholder":"Search every title, explanation and tag…",
  "search.empty":"No matches.", "search.hint":"↑↓ to move · Enter to open · Esc to close",
"search.in":"in", "search.inTitle":"title", "search.inBody":"explanation", "search.inTag":"tag",
  "detail.addTag":"+ tag", "detail.removeTag":"Remove tag",
  "outline.up":"Move up", "outline.down":"Move down",
  "settings.title":"Settings", "settings.sub":"Preferences and where your ideas are kept.",
  "settings.language":"Language", "settings.languageHelp":"Mixed keeps Indonesian sentences while leaving technical terms in English.",
  "nav.main":"Main navigation", "lib.folders":"Folders", "lib.continue":"Continue", "lib.today":"Today", "lib.yesterday":"Yesterday", "menu.more":"More",
  "save.saved":"Saved", "save.saving":"Saving…", "save.error":"Save failed",
  "settings.appearance":"Appearance", "settings.appearanceHelp":"Light or dark. The choice is saved and applies to the whole app.", "settings.themeLight":"Light", "settings.themeDark":"Dark",
  "settings.langId":"Indonesia", "settings.langMix":"Mixed", "settings.langEn":"English",
  "settings.data":"Your data", "settings.dbPath":"Database file", "settings.stats":"Contents",
  "settings.maps":"maps", "settings.nodes":"branches", "settings.tags":"tags",
  "settings.samples":"Sample data", "settings.samplesHelp":"The sample maps show what the app can do. Remove them whenever you are ready; the layouts and behaviour stay exactly the same.",
  "settings.removeSamples":"Remove sample maps", "settings.reseed":"Restore sample maps",
  "settings.about":"About",
  "settings.aboutBody":"branch keeps everything on this laptop. Nothing is uploaded anywhere, and the app works without an internet connection.",
  "settings.offline":"Works offline",
  "lib.searchPlaceholder":"Search maps and folders…",
  "lib.sizeLarge":"Large icons", "lib.sizeMedium":"Medium icons", "lib.sizeSmall":"Small icons",
  "folder.all":"All", "date.today":"Today", "date.yesterday":"Yesterday",
  "lib.newFolder":"+ Folder", "lib.folderEmpty":"Empty",
  "lib.folderCount":"{n} maps", "lib.mapMeta":"{n} branches",
  "lib.status":"{f} folders · {m} maps",
  "lib.empty":"This folder is empty. Create a map, or drag one in here.",
  "lib.dropHere":"Drop here",
  "lib.back":"All Maps", "lib.dragHint":"Drag a map onto a folder to move it",
  "lib.folderName":"Folder name",
  "lib.inFolder":"in {name}",
  "menu.newMapHere":"New map here",
  "menu.open":"Open", "menu.rename":"Rename", "menu.duplicate":"Duplicate",
  "menu.move":"Move to folder…", "menu.delete":"Delete", "menu.deleteFolder":"Delete folder",
  "dialog.save":"Save", "dialog.moveTitle":"Move to folder",
  "dialog.rootLabel":"All Maps (no folder)",
  "dialog.deleteFolder":"Delete \u201c{name}\u201d? The maps inside stay, they only move back to All Maps.",
  "toast.renamed":"Renamed", "toast.moved":"Moved", "toast.folderNew":"Folder created",
  "toast.folderDeleted":"Folder deleted", "toast.mapDeleted":"Map deleted",
  "boot.loading":"Getting your database ready…",
  "boot.errorTitle":"branch could not start",
  "boot.errorHint":"Close the app and open it again. If it keeps happening, the database file may need to be removed from the path shown in Settings.",
  "map.titleLabel":"Map title",
  "ribbon":"Interface prototype. Everything here is clickable, but the data is a demo and nothing is saved.",
  "badge.sample":"sample", "toast.duplicated":"Map duplicated",
  "empty.pickMapTitle":"Pick or create a map",
  "empty.pickMapBody":"Every map is one canvas of ideas: a single central idea with branches beneath it.",
  "confirmDelete":'Delete "{title}" along with every branch underneath it? This cannot be undone.',
  "node.untitled":"Untitled branch", "node.centralIdea":"Central Idea",
  "node.newBranch":"New Branch",
  "map.untitled":"Untitled Map", "map.copySuffix":"(copy)",
  "toast.cycle":"A branch cannot be moved into its own descendant.",
  "dialog.cancel":"Cancel", "dialog.delete":"Delete", "confirmDeleteTitle":"Delete branch",
  "dialog.linkTitle":"Add a link", "dialog.linkOk":"Add link", "dialog.linkUrl":"Address",
  "dialog.linkBad":"Enter an address starting with http.",
  "toast.newMap":"New map created", "toast.fav":"Added to favorites", "toast.unfav":"Removed from favorites",
  "toast.deleted":"Branch deleted", "toast.branch":"Branch added",
  "toast.undone":"Undone", "toast.nothingToUndo":"Nothing to undo",
  "toast.samplesRemoved":"{n} sample maps removed", "toast.samplesBack":"{n} sample maps restored",
  "toast.lang":"Language changed", "toast.noRoot":"Add a central idea first",
  "outline.hint":"Drag a branch onto another to move it. Use ↑↓ to reorder.",
  "canvas.hint":"Drag a card to move it · drag the background to pan · scroll or Ctrl +/− to zoom · double-click a card to hide its branches",
  "canvas.tidy":"Tidy", "canvas.tidyHelp":"Tidy the whole map without changing zoom or direction (Shift+R)",
  "canvas.tidyBranch":"Tidy this branch",
  "canvas.more":"More layout options", "canvas.fromScratch":"Arrange from scratch", "canvas.auto":"Auto",
  "canvas.autoHelp":"Tidy automatically after cards move or branches change",
  "canvas.dirRight":"Right", "canvas.dirLeft":"Left", "canvas.dirDown":"Down", "canvas.dirUp":"Up",
  "canvas.dirTwoH":"Two sides: left and right", "canvas.dirTwoV":"Two sides: top and bottom",
  "toast.tidied":"Tidied", "toast.tidyNone":"Already tidy",
  "confirm.arrangeTitle":"Arrange from scratch",
  "confirm.arrangePinned":"Some cards were moved by hand. Arranging from scratch will move them too. Continue?",
  "node.hideBody":"Hide description", "node.showBody":"Show description",
  "node.hideKids":"Hide branches", "node.showKids":"Show branches",
  "toast.arranged":"Positions arranged",
  "node.count":"{n} branches"
} as const;

export type StringKey = keyof typeof en;

export const id: Record<StringKey, string> = {
"nav.allMaps":"Semua Peta", "nav.favorites":"Favorit", "nav.tags":"Tag",
  "nav.settings":"Pengaturan", "nav.newMap":"+ Peta Baru",
  "side.maps":"Peta", "empty.noMaps":"Belum ada apa pun di sini.", "empty.noBranches":"Peta ini masih kosong.",
  "mode.canvas":"Kanvas", "mode.outline":"Kerangka",
  "head.newCentral":"+ Ide Pusat", "head.favorite":"☆ Favorit", "head.favorited":"★ Favorit",
  "head.duplicate":"Duplikat",
  "head.fit":"Paskan", "head.search":"Cari",
  "pane.addBranch":"+ Cabang",
  "detail.coreIdea":"Inti ide", "detail.explanation":"Penjelasan lengkap",
  "detail.placeholder":"Tulis seluruh gagasannya di sini…", "detail.color":"Warna", "detail.tags":"Tag",
  "detail.delete":"Hapus cabang", "detail.pick":"Pilih satu cabang untuk membaca dan menyunting penjelasannya.",
  "detail.parent":"Induk", "detail.root":"ide pusat", "detail.noParent":"-",
  "rt.bold":"Tebal", "rt.italic":"Miring", "rt.ul":"Daftar butir", "rt.ol":"Daftar nomor",
  "rt.link":"Tautan", "rt.clear":"Hapus format",
  "search.placeholder":"Cari di semua judul, penjelasan, dan tag…",
  "search.empty":"Tidak ada yang cocok.", "search.hint":"↑↓ pindah · Enter buka · Esc tutup",
"search.in":"di", "search.inTitle":"judul", "search.inBody":"penjelasan", "search.inTag":"tag",
  "detail.addTag":"+ tag", "detail.removeTag":"Hapus tag",
  "outline.up":"Naikkan", "outline.down":"Turunkan",
  "settings.title":"Pengaturan", "settings.sub":"Preferensi dan tempat idemu disimpan.",
  "settings.language":"Bahasa", "settings.languageHelp":"Campuran memakai kalimat Indonesia dengan istilah teknis tetap Inggris.",
  "nav.main":"Navigasi utama", "lib.folders":"Folder", "lib.continue":"Lanjutkan", "lib.today":"Hari ini", "lib.yesterday":"Kemarin", "menu.more":"Lainnya",
  "save.saved":"Tersimpan", "save.saving":"Menyimpan…", "save.error":"Gagal menyimpan",
  "settings.appearance":"Tampilan", "settings.appearanceHelp":"Terang atau gelap. Pilihanmu tersimpan dan berlaku untuk seluruh aplikasi.", "settings.themeLight":"Terang", "settings.themeDark":"Gelap",
  "settings.langId":"Indonesia", "settings.langMix":"Campuran", "settings.langEn":"Inggris",
  "settings.data":"Datamu", "settings.dbPath":"Berkas database", "settings.stats":"Isi",
  "settings.maps":"peta", "settings.nodes":"cabang", "settings.tags":"tag",
  "settings.samples":"Data contoh", "settings.samplesHelp":"Peta contoh ada di sini untuk menunjukkan apa yang bisa dilakukan aplikasi. Hapus kapan saja kamu siap.",
  "settings.removeSamples":"Hapus peta contoh", "settings.reseed":"Kembalikan peta contoh",
  "settings.about":"Tentang",
  "settings.aboutBody":"branch menyimpan semuanya di laptop ini. Tidak ada yang dikirim ke mana pun, dan aplikasi tetap bekerja tanpa koneksi internet.",
  "settings.offline":"Bekerja tanpa internet",
  "lib.searchPlaceholder":"Cari map dan folder…",
  "lib.sizeLarge":"Ikon besar", "lib.sizeMedium":"Ikon sedang", "lib.sizeSmall":"Ikon kecil",
  "folder.all":"Semua", "date.today":"Hari ini", "date.yesterday":"Kemarin",
  "lib.newFolder":"+ Folder", "lib.folderEmpty":"Kosong",
  "lib.folderCount":"{n} map", "lib.mapMeta":"{n} cabang",
  "lib.status":"{f} folder · {m} map",
  "lib.empty":"Folder ini kosong. Buat map baru, atau tarik map ke sini.",
  "lib.dropHere":"Lepaskan di sini",
  "lib.back":"Semua Map", "lib.dragHint":"Tarik map ke folder untuk memindahkannya",
  "lib.folderName":"Nama folder",
  "lib.inFolder":"di {name}",
  "menu.newMapHere":"Map baru di sini",
  "menu.open":"Buka", "menu.rename":"Ganti nama", "menu.duplicate":"Duplikat",
  "menu.move":"Pindahkan ke folder…", "menu.delete":"Hapus", "menu.deleteFolder":"Hapus folder",
  "dialog.save":"Simpan", "dialog.moveTitle":"Pindahkan ke folder",
  "dialog.rootLabel":"Semua Map (tanpa folder)",
  "dialog.deleteFolder":"Hapus \u201c{name}\u201d? Map di dalamnya tetap ada, hanya kembali ke Semua Map.",
  "toast.renamed":"Nama diubah", "toast.moved":"Dipindahkan", "toast.folderNew":"Folder dibuat",
  "toast.folderDeleted":"Folder dihapus", "toast.mapDeleted":"Map dihapus",
  "boot.loading":"Menyiapkan database…",
  "boot.errorTitle":"branch gagal dijalankan",
  "boot.errorHint":"Tutup aplikasi lalu buka lagi. Kalau tetap terjadi, berkas database mungkin perlu dihapus dari lokasi yang ditampilkan di Pengaturan.",
  "map.titleLabel":"Judul peta",
  "ribbon":"Prototipe antarmuka. Semua bisa diklik, tapi datanya contoh dan tidak ada yang tersimpan.",
  "badge.sample":"contoh", "toast.duplicated":"Peta diduplikat",
  "empty.pickMapTitle":"Pilih atau buat peta",
  "empty.pickMapBody":"Setiap peta adalah satu kanvas ide: satu ide pusat dengan cabang-cabang di bawahnya.",
  "confirmDelete":'Hapus "{title}" beserta seluruh cabang di bawahnya? Tindakan ini tidak bisa dibatalkan.',
  "node.untitled":"Cabang tanpa judul", "node.centralIdea":"Ide Pusat",
  "node.newBranch":"Cabang Baru",
  "map.untitled":"Peta Tanpa Judul", "map.copySuffix":"(salinan)",
  "toast.cycle":"Cabang tidak bisa dipindahkan ke dalam cabang turunannya sendiri.",
  "dialog.cancel":"Batal", "dialog.delete":"Hapus", "confirmDeleteTitle":"Hapus cabang",
  "dialog.linkTitle":"Tambah tautan", "dialog.linkOk":"Tambah tautan", "dialog.linkUrl":"Alamat",
  "dialog.linkBad":"Masukkan alamat yang diawali http.",
  "toast.newMap":"Peta baru dibuat", "toast.fav":"Ditambahkan ke favorit", "toast.unfav":"Dihapus dari favorit",
  "toast.deleted":"Cabang dihapus", "toast.branch":"Cabang ditambahkan",
  "toast.undone":"Dibatalkan", "toast.nothingToUndo":"Tidak ada yang bisa dibatalkan",
  "toast.samplesRemoved":"{n} peta contoh dihapus", "toast.samplesBack":"{n} peta contoh dipulihkan",
  "toast.lang":"Bahasa diganti", "toast.noRoot":"Buat ide pusat dulu",
  "outline.hint":"Tarik satu cabang ke cabang lain untuk memindahkannya. Pakai ↑↓ untuk mengurutkan.",
  "canvas.hint":"Tarik kartu untuk memindahkannya · tarik latar untuk menggeser · gulir atau Ctrl +/− untuk zoom · klik ganda untuk menyembunyikan cabangnya",
  "canvas.tidy":"Rapikan", "canvas.tidyHelp":"Rapikan seluruh peta tanpa mengubah zoom atau arah (Shift+R)",
  "canvas.tidyBranch":"Rapikan cabang ini",
  "canvas.more":"Opsi tata letak", "canvas.fromScratch":"Susun dari awal", "canvas.auto":"Otomatis",
  "canvas.autoHelp":"Rapikan otomatis setiap kartu dipindah atau cabang berubah",
  "canvas.dirRight":"Kanan", "canvas.dirLeft":"Kiri", "canvas.dirDown":"Bawah", "canvas.dirUp":"Atas",
  "canvas.dirTwoH":"Dua sisi: kiri dan kanan", "canvas.dirTwoV":"Dua sisi: atas dan bawah",
  "toast.tidied":"Dirapikan", "toast.tidyNone":"Sudah rapi",
  "confirm.arrangeTitle":"Susun dari awal",
  "confirm.arrangePinned":"Ada kartu yang sudah kamu tarik. Susun dari awal akan memindahkannya juga. Lanjutkan?",
  "node.hideBody":"Sembunyikan penjelasan", "node.showBody":"Tampilkan penjelasan",
  "node.hideKids":"Sembunyikan cabang", "node.showKids":"Tampilkan cabang",
  "toast.arranged":"Posisi disusun ulang",
  "node.count":"{n} cabang"
};

/**
 * Kunci yang tetap berbahasa Inggris di mode Campuran.
 * Daftar inilah yang membuat mode Campuran punya arti — tanpa ini, mode itu
 * hanya duplikat dari mode Indonesia.
 */
const TECHNICAL: ReadonlySet<StringKey> = new Set<StringKey>([
"nav.allMaps","nav.newMap","mode.canvas","mode.outline","pane.addBranch",
  "detail.coreIdea","settings.title","settings.stats","side.maps",
  "settings.maps","settings.nodes","settings.tags","settings.removeSamples","settings.reseed"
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
