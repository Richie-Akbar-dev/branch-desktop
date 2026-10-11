/**
 * Tipe domain "branch".
 *
 * Sengaja dipisah dari tipe tabel database (src/db/schema.ts). Kamu mungkin
 * bertanya kenapa repot-repot — jawabannya ada pada pertanyaanmu sendiri:
 * "apakah nanti masih bisa menampung sinkronisasi?"
 *
 * Lapisan UI sebaiknya HANYA mengenal tipe di file ini, dan HANYA berbicara
 * lewat `WorkspaceRepository` (src/data/repo.ts). Selama itu dipatuhi, saat
 * nanti kamu menambahkan sinkronisasi antar perangkat, yang berubah cuma isi
 * repo — bukan kanvas, bukan outline, bukan panel penjelasan.
 */

export type Folder = {
  id: string;
  name: string;
  color: string;
  /** null = folder tingkat atas. */
  parentId: string | null;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
};

export type IdeaMap = {
  id: string;
  title: string;
  summary: string;
  isFavorite: boolean;
  isArchived: boolean;
  /** true untuk map contoh yang disediakan saat pertama kali dibuka. */
  isSample: boolean;
  /** Folder induknya. null = berada di akar dasbor. */
  folderId: string | null;
  /** Dipakai untuk ikon map di dasbor. */
  color: string | null;
  /** Kapan map terakhir dibuka. Dasbor mengurutkan dari yang paling baru dibuka. */
  lastOpenedAt: number;
  createdAt: number;
  updatedAt: number;
};

export type IdeaNode = {
  id: string;
  mapId: string;
  /** null = node ini adalah ide pusat. Hanya boleh ada satu per map. */
  parentId: string | null;
  /** Inti ide, singkat. */
  title: string;
  /** Penjelasan lengkap, HTML tersanitasi. */
  body: string;
  color: string | null;
  x: number;
  y: number;
  sortOrder: number;
  /** Cabang di bawah kartu ini disembunyikan. */
  isCollapsed: boolean;
  /** Penjelasan di dalam kartu disembunyikan; judul dan cabangnya tetap tampil. */
  bodyHidden: boolean;
  /** Kartu sudah ditarik pengguna — tata letak otomatis tidak menyentuhnya. */
  pinned: boolean;
  /** Naik setiap kali node disunting. Bekal untuk deteksi konflik saat sync. */
  version: number;
  createdAt: number;
  updatedAt: number;
};

export type Tag = {
  id: string;
  name: string;
  color: string;
};

export type SearchHit = {
  mapId: string;
  mapTitle: string;
  nodeId: string;
  nodeTitle: string;
  /** Potongan teks di sekitar kata yang cocok. */
  snippet: string;
  matchedIn: "title" | "body" | "tag";
};

/** Bentuk pohon yang dipakai canvas & outline view. */
export type NodeTree = IdeaNode & { children: NodeTree[] };

/** Penyaring yang sedang aktif di dasbor. */
export type LibraryFilter = "all" | "favorites" | "archive";

/** Ukuran ikon di dasbor, seperti di pengelola berkas. */
export type IconSize = "large" | "medium" | "small";

export type MapFilter = {
  /** undefined = jangan disaring. */
  archived?: boolean;
  favorite?: boolean;
  tagId?: string;
  /** Folder induk. null = hanya map di akar, undefined = jangan disaring. */
  folderId?: string | null;
};
