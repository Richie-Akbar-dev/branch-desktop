/**
 * Data contoh saat pertama kali dibuka.
 *
 * Ini bukan sekadar pemanis. Aplikasi yang kosong saat pertama dibuka membuat
 * penggunanya (termasuk kamu sendiri, dua minggu lagi) tidak tahu fitur mana yang
 * sebenarnya ada. Satu map yang sudah terisi menjelaskannya jauh lebih cepat
 * daripada halaman petunjuk mana pun.
 *
 * Map contoh ditandai `is_sample`, jadi nanti kamu bisa menghapus semuanya
 * sekaligus tanpa menyentuh map buatanmu sendiri.
 */
import type { LocalRepository } from "./repo";

type SeedBranch = {
  title: string;
  body: string;
  color?: string;
  children?: SeedBranch[];
};

const COFFEE_SHOP: SeedBranch[] = [
  {
    title: "Launch My Coffee Shop",
    color: "#c98a5b",
    body: "<p>Membuka kedai kopi kecil di kota sendiri. Target: buka pintu dalam <strong>enam bulan</strong>, modal awal terkumpul, dan satu lokasi yang sudah lolos uji lalu lintas pejalan kaki.</p>",
    children: [
      {
        title: "Concept",
        color: "#c98a5b",
        body: "<p>Kedai kopi bertema <em>slow morning</em> — tempat orang datang untuk duduk lama, bukan sekadar membeli lalu pergi.</p><ul><li>Tiga hal yang harus terasa begitu masuk: hangat, tenang, wangi.</li><li>Kursi nyaman lebih penting daripada jumlah kursi.</li><li>Tanpa wifi cepat. Itu bukan kekurangan, itu pilihan.</li></ul>",
        children: [
          {
            title: "Name and identity",
            body: "<p>Nama harus mudah dieja lewat telepon dan tidak bentrok dengan merek lain. Uji tiga kandidat ke dua puluh orang dan pilih yang paling sering diingat kembali setelah sehari.</p>",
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
    ],
  },
];

const SAMPLE_IDEAS: Array<{ title: string; summary: string; branches: SeedBranch[] }> = [
  {
    title: "Launch My Coffee Shop",
    summary: "Membuka kedai kopi kecil dalam enam bulan — konsep, lokasi, menu, biaya, pemasaran.",
    branches: COFFEE_SHOP,
  },
  {
    title: "Write a Short Book",
    summary: "Rencana menulis satu buku tipis dan menerbitkannya sendiri.",
    branches: [
      {
        title: "The argument",
        body: "<p>Satu buku, satu gagasan. Kalau gagasannya perlu dua kalimat untuk dijelaskan, buku itu belum siap ditulis.</p>",
        children: [
          {
            title: "One sentence promise",
            body: "<p>Tulis janji buku ini dalam satu kalimat, dan tempel di atas meja. Setiap bab harus bisa menjawab: apakah ini mengantarkan pembaca ke janji itu?</p>",
          },
        ],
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
];

/** Mengisi data contoh hanya kalau database masih kosong. */
export async function seedIfEmpty(repo: LocalRepository): Promise<boolean> {
  const existing = await repo.listMaps({ archived: false });
  if (existing.length > 0) return false;
  await insertSamples(repo);
  return true;
}

/**
 * Menyisipkan ulang map contoh. Dipakai tombol "Kembalikan peta contoh" di
 * pengaturan — jadi orang yang sudah menghapus contohnya bisa memanggilnya kembali.
 */
export async function insertSamples(repo: LocalRepository): Promise<number> {
  for (const sample of SAMPLE_IDEAS) {
    const map = await repo.createMap({
      title: sample.title,
      summary: sample.summary,
      isSample: true,
    });
    await insertBranches(repo, map.id, null, sample.branches, 0, 0);
  }
  return SAMPLE_IDEAS.length;
}

/**
 * Menyisipkan cabang secara rekursif.
 *
 * Posisi di kanvas dihitung sederhana di sini (anak disebar ke kanan induknya).
 * Nanti, ketika layout otomatis di canvas sudah ada, fungsi inilah yang diganti —
 * bukan skema database.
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
      x: depth * 320,
      y: row * 140,
    });

    if (branch.children && branch.children.length > 0) {
      row = await insertBranches(repo, mapId, node.id, branch.children, depth + 1, row + 1);
    }
    row += 1;
  }

  return row;
}
