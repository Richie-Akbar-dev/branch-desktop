/**
 * Data contoh saat pertama kali dibuka.
 *
 * Ini bukan sekadar pemanis. Aplikasi yang kosong saat pertama dibuka membuat
 * penggunanya tidak tahu fitur mana yang sebenarnya ada. Satu map yang sudah
 * terisi menjelaskannya jauh lebih cepat daripada halaman petunjuk mana pun.
 *
 * Semua ditandai `isSample`, jadi bisa dihapus sekaligus tanpa menyentuh
 * map buatanmu sendiri.
 */
import { colorFor, type LocalRepository } from "./repo";

type SeedBranch = {
  title: string;
  body: string;
  color?: string;
  tags?: string[];
  children?: SeedBranch[];
};

type SeedFolder = { ref: string; name: string; color: string };

const FOLDERS: SeedFolder[] = [
  { ref: "f-bisnis", name: "Bisnis", color: "#c98a5b" },
  { ref: "f-nulis", name: "Menulis", color: "#7c9cff" },
  { ref: "f-ide", name: "Ide Cepat", color: "#7fbf7f" },
];

const COFFEE_BRANCHES: SeedBranch[] = [
  {
    title: "Concept",
    color: "#c98a5b",
    tags: ["konsep"],
    body: "<p>Kedai kopi bertema <em>slow morning</em> — tempat orang datang untuk duduk lama, bukan sekadar membeli lalu pergi.</p><ul><li>Tiga hal yang harus terasa begitu masuk: hangat, tenang, wangi.</li><li>Kursi nyaman lebih penting daripada jumlah kursi.</li><li>Tanpa wifi cepat. Itu bukan kekurangan, itu pilihan.</li></ul>",
    children: [
      {
        title: "Name and identity",
        body: "<p>Nama harus mudah dieja lewat telepon dan tidak bentrok dengan merek lain. Uji tiga kandidat ke dua puluh orang, lalu pilih yang paling sering diingat kembali setelah sehari.</p>",
      },
      {
        title: "The feeling on entry",
        body: "<p>Pencahayaan 2700K, musik di bawah 60 dB, dan tidak ada layar menyala di area duduk utama. Semua ini bisa diuji sebelum kedai dibuka — cukup dengan ruangan tiruan selama satu sore.</p>",
      },
    ],
  },
  {
    title: "Location",
    color: "#7c9cff",
    tags: ["lokasi"],
    body: "<p>Lokasi dipilih dari data, bukan dari perasaan. Hitung pejalan kaki yang lewat pada tiga waktu berbeda sebelum menandatangani apa pun.</p><ul><li>Pagi 07.00–09.00: pekerja menuju kantor</li><li>Siang 12.00–14.00: makan siang</li><li>Sore 16.00–18.00: pulang kerja dan mahasiswa</li></ul>",
    children: [
      {
        title: "Shortlist two streets",
        body: "<p>Satu jalan utama dengan sewa mahal tapi ramai, satu jalan sekunder yang lebih tenang. Bandingkan bukan hanya harga sewanya, tapi <strong>biaya per pejalan kaki yang lewat</strong>.</p>",
      },
      {
        title: "Lease terms",
        body: "<p>Cari kontrak minimal tiga tahun dengan opsi perpanjangan, dan pastikan ada klausul keluar bila renovasi jalan menghalangi akses lebih dari dua minggu.</p>",
      },
    ],
  },
  {
    title: "Menu",
    color: "#7fbf7f",
    tags: ["menu"],
    body: "<p>Menu awal dibatasi delapan minuman dan empat makanan. Menu panjang membuat kualitas tidak konsisten dan bahan terbuang.</p><ul><li>Dua signature yang tidak ada di tempat lain</li><li>Satu kopi susu yang jadi tumpuan penjualan sehari-hari</li><li>Satu pilihan tanpa kafein untuk yang datang menemani</li></ul>",
    children: [
      {
        title: "Signature drinks",
        body: "<p>Kembangkan dari bahan lokal: gula aren, pandan, atau kelapa. Tujuannya agar rasanya sulit ditiru kedai lain di sekitar sini.</p>",
      },
      {
        title: "Food pairing",
        body: "<p>Roti panggang dan pastry sederhana. Semua harus bisa disiapkan di bawah dua menit saat jam sibuk.</p>",
      },
    ],
  },
  {
    title: "Budget",
    color: "#e0b64f",
    tags: ["modal"],
    body: "<p>Modal awal dipisah tiga pos, karena menggabungkannya membuat pengeluaran terasa lebih ringan daripada kenyataannya.</p><ul><li>Peralatan: mesin espresso, grinder, kulkas, mesin kasir</li><li>Renovasi: meja, kursi, listrik, pencahayaan</li><li>Operasional: tiga bulan biaya sewa dan gaji sebagai bantalan</li></ul>",
    children: [
      {
        title: "Equipment list",
        body: "<p>Mesin espresso bekas berkualitas lebih masuk akal daripada mesin baru kelas bawah. Alokasikan dana lebih besar untuk <strong>grinder</strong> — di situ selisih rasa paling terasa.</p>",
      },
      {
        title: "Runway",
        body: "<p>Siapkan dana untuk enam bulan tanpa laba. Kedai kopi hampir selalu butuh tiga sampai empat bulan sebelum jumlah pelanggan tetap terbentuk.</p>",
      },
    ],
  },
  {
    title: "Marketing",
    color: "#c77fc7",
    tags: ["pemasaran"],
    body: "<p>Sebelum membuka pintu, sudah harus ada seratus orang yang menunggu. Pemasaran bukan kegiatan setelah buka, tapi kegiatan sebelum sewa ditandatangani.</p><ul><li>Bangun daftar tunggu lewat halaman sederhana</li><li>Dokumentasikan proses renovasi — orang menyukai cerita di baliknya</li><li>Adakan sesi cicip gratis untuk tetangga sekitar</li></ul>",
    children: [
      {
        title: "Opening week plan",
        body: "<p>Tujuh hari, tema berbeda setiap hari, agar setiap orang punya alasan datang lebih dari sekali.</p>",
      },
      {
        title: "Regulars program",
        body: "<p>Kartu stempel sederhana bekerja lebih baik daripada aplikasi di awal. Yang penting adalah pegawai mengenali wajahnya, bukan sistemnya.</p>",
      },
    ],
  },
];

const SEED: Array<{
  folder: string | null;
  title: string;
  summary: string;
  color: string;
  tags: string[];
  body: string;
  /** Satu map contoh ditandai favorit supaya filter "Favorit" tidak kosong. */
  favorite?: boolean;
  children: SeedBranch[];
}> = [
  {
    folder: "f-bisnis",
    title: "Launch My Coffee Shop",
    favorite: true,
    summary: "Membuka kedai kopi kecil dalam enam bulan — konsep, lokasi, menu, biaya, pemasaran.",
    color: "#c98a5b",
    tags: ["bisnis", "2026"],
    body: "<p>Membuka kedai kopi kecil di kota sendiri. Target: buka pintu dalam <strong>enam bulan</strong>, modal awal terkumpul, dan satu lokasi yang sudah lolos uji lalu lintas pejalan kaki.</p>",
    children: COFFEE_BRANCHES,
  },
  {
    folder: "f-nulis",
    title: "Write a Short Book",
    summary: "Rencana menulis satu buku tipis dan menerbitkannya sendiri.",
    color: "#7c9cff",
    tags: ["menulis"],
    body: "<p>Satu buku, satu gagasan. Kalau gagasannya perlu dua kalimat untuk dijelaskan, buku itu belum siap ditulis.</p>",
    children: [
      {
        title: "The argument",
        body: "<p>Tulis janji buku ini dalam satu kalimat, dan tempel di atas meja. Setiap bab harus bisa menjawab: apakah ini mengantarkan pembaca ke janji itu?</p>",
      },
      {
        title: "Writing rhythm",
        body: "<p>Empat ratus kata setiap pagi sebelum jam sembilan. Kecil, tapi tidak bisa ditawar — konsistensi mengalahkan semangat.</p>",
      },
      {
        title: "Publishing route",
        body: "<p>Terbitkan sendiri: biaya lebih rendah, kendali lebih besar, dan waktu terbit jauh lebih cepat.</p>",
      },
    ],
  },
  {
    folder: null,
    title: "Aplikasi branch",
    summary: "Catatan pengerjaan aplikasi ini sendiri — kanvas, data lokal, ekspor.",
    color: "#6fb3b8",
    tags: ["proyek"],
    body: "<p>Rencana pengerjaan aplikasi desktop ini, disimpan memakai aplikasinya sendiri.</p>",
    children: [
      {
        title: "Canvas",
        body: "<p>Tata letak pohon: kedalaman jadi sumbu x, urutan baris jadi sumbu y. Cabang yang disembunyikan tidak dihitung anaknya.</p>",
        children: [
          {
            title: "Minimap",
            body: "<p>Kotak putus-putus menandai area yang sedang terlihat. Diperbarui setiap kali kanvas digeser.</p>",
          },
          {
            title: "Kartu cabang",
            body: "<p>Lebar tetap 212px. Judul maksimal dua baris, penjelasan tiga baris. Kalau lebih, dipotong dengan elipsis.</p>",
          },
        ],
      },
      {
        title: "Data lokal",
        body: "<p>SQLite lewat rusqlite, dijembatani Drizzle memakai driver sqlite-proxy. Semua id berupa uuid.</p>",
      },
      {
        title: "Exports",
        body: "<p>Markdown, PNG, dan PDF. Belum dikerjakan — menunggu tampilan disetujui lebih dulu.</p>",
      },
    ],
  },
  {
    folder: null,
    title: "Belajar Rust",
    summary: "Rencana belajar Rust secukupnya, bukan sampai mahir.",
    color: "#d9826b",
    tags: ["belajar"],
    body: "<p>Rust hanya dipakai untuk lapisan tipis di bawah aplikasi ini. Tidak perlu mahir — cukup paham sampai bisa membaca dan mengubah 200 baris.</p>",
    children: [
      {
        title: "Yang perlu dikuasai",
        body: "<p>Cukup untuk berani: ownership dasar, <code>Result</code> dan <code>?</code>, trait sederhana, dan cara membaca pesan error dari compiler.</p>",
      },
      {
        title: "Latihan",
        body: "<p>Latihan paling berguna: menambah satu perintah Tauri sendiri dan menyambungkannya ke TypeScript.</p>",
      },
    ],
  },
];

/** Mengisi data contoh hanya kalau database masih kosong. */
export async function seedIfEmpty(repo: LocalRepository): Promise<boolean> {
  const existing = await repo.listMaps({});
  if (existing.length > 0) return false;
  await insertSamples(repo);
  return true;
}

/**
 * Menyisipkan ulang map contoh — dipakai tombol "Kembalikan peta contoh" di
 * Pengaturan, jadi orang yang sudah menghapusnya bisa memanggilnya kembali.
 */
export async function insertSamples(repo: LocalRepository): Promise<number> {
  const folderIds: Record<string, string> = {};
  for (const folder of FOLDERS) {
    const created = await repo.createFolder({ name: folder.name, color: folder.color });
    folderIds[folder.ref] = created.id;
  }

  const base = Date.now();

  for (const [index, sample] of SEED.entries()) {
    const map = await repo.createMap({
      title: sample.title,
      summary: sample.summary,
      isSample: true,
      folderId: sample.folder ? (folderIds[sample.folder] ?? null) : null,
      color: sample.color,
      isFavorite: sample.favorite === true,
      // Waktunya dibedakan supaya urutan "Terakhir diubah" benar-benar terlihat.
      createdAt: base - index * 86_400_000,
      updatedAt: base - index * 2_600_000,
    });
    /* Ide pusatnya lebih dulu: satu cabang berisi judul dan penjelasan peta itu
       sendiri. Ini bagian dari rancangan, bukan hiasan — tanpa ide pusat, kanvas
       dimulai tanpa titik yang menjelaskan seluruh peta. */
    const center = await repo.createNode({
      mapId: map.id,
      parentId: null,
      title: sample.title,
      body: sample.body,
      color: sample.color,
      x: 0,
      y: 0,
    });
    if (sample.tags.length > 0) {
      await repo.setNodeTags(center.id, sample.tags);
    }

    await insertBranches(repo, map.id, center.id, sample.children, 1, 0);
  }

  return SEED.length;
}

/**
 * Menyisipkan cabang secara rekursif.
 *
 * Posisi awal hanya perkiraan kasar (anak disebar ke kanan induknya); tata letak
 * sebenarnya dihitung `applyLayout` saat map dibuka. Yang disimpan di sini cuma
 * supaya tidak semua kartu bertumpuk di titik (0,0).
 */
async function insertBranches(
  repo: LocalRepository,
  mapId: string,
  parentId: string | null,
  branches: SeedBranch[],
  depth: number,
  startRow: number,
): Promise<number> {
  let row = startRow;

  for (const branch of branches) {
    const node = await repo.createNode({
      mapId,
      parentId,
      title: branch.title,
      body: branch.body,
      color: branch.color ?? null,
      x: depth * 300,
      y: row * 118,
    });

    if (branch.tags && branch.tags.length > 0) {
      await repo.setNodeTags(node.id, branch.tags);
    }

    if (branch.children && branch.children.length > 0) {
      row = await insertBranches(repo, mapId, node.id, branch.children, depth + 1, row + 1);
    }
    row += 1;
  }

  return row;
}

/** Warna untuk map baru — disimpan di sini supaya konsisten dengan data contoh. */
export function sampleColor(index: number): string {
  return colorFor(index);
}
