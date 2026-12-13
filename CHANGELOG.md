# Changelog

Semua perubahan penting pada proyek ini dicatat di sini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/),
dan proyek ini memakai [Semantic Versioning](https://semver.org/lang/id/).

## [Belum dirilis]

### Diubah
- Tombol "Paskan" dipisah dari "Rapikan"; "Susun ulang" lama diganti menu "...".
- Tampilan dirombak: palet hitam, putih, dan lime; ubin radius besar; kontrol berbentuk pill.
- Font Instrument Sans (antarmuka) dan Newsreader (panel penjelasan), keduanya dibundel lokal.
- Dasbor: rail ikon, kartu "Lanjutkan", thumbnail struktur cabang di setiap kartu, tab folder pill.
- Ruang kerja: header baru, kanvas bertitik, kartu cabang dengan batang warna, garis 2px.
- Panel penjelasan: judul dan isi serif, toolbar ikon, tag bisa ditambah.
- Overlay, dialog, menu, dan Pengaturan memakai gaya yang sama.
- Ikon SVG menggantikan karakter ⚙, 🔗, ⌫, dan ⋯.

### Ditambahkan
- Tab "Semua" menampilkan semua map; tab folder dan "Semua" jadi target seret.
- Kartu map bisa dibuka dengan keyboard (Enter/Spasi) dan menu lewat klik kanan.
- Input tag di panel penjelasan; duplikat diabaikan.
- Pintasan Shift+A (cabang anak) dan Shift+E (kotak saudara).
- Dukungan "kurangi gerakan" dari sistem dan fokus keyboard yang selalu terlihat.
- Kaki kanvas: [- zoom +] [Paskan] [Rapikan] dan menu "..." berisi "Susun dari awal" (enam arah) dan sakelar Otomatis.
- Rapikan (Shift+R) menata kartu tanpa mengubah kamera; dengan cabang terpilih, hanya subpohonnya yang ditata.
- Rapikan membaca arah cabang dari vektor pusat induk ke pusat anak (dinormalisasi ukuran kartu), bukan dari jarak tepi. Kanan atas tetap kanan, atas tetap atas.
- Jarak tata letak dipisah per orientasi dan disimpan di satu tempat (`GAPS`): horizontal 72 px ke samping dengan celah 24 px; vertikal 64 px ke bawah dengan celah 32 px. Peta ke kanan tidak lagi setinggi peta ke bawah.
- Susun dari awal dan Rapikan memakai satu mesin penataan (pemusatan dan pembulatan 2 px yang sama). Rapikan tepat setelah susun dari awal tidak lagi menggeser kartu.
- Rapikan (tombol dan Shift+R) selalu menata seluruh peta, apa pun seleksinya. "Rapikan cabang ini" ada di menu "..." dan klik kanan kartu, aktif bila cabang punya anak.
- Seleksi kartu bisa dibatalkan: Escape dan klik latar kosong (geseran latar tidak membatalkan).
- Susun otomatis merapikan seluruh peta sekitar 150 ms setelah kartu dijatuhkan atau struktur berubah; tidak jalan saat menarik atau mengetik.
- Susun otomatis menganimasikan kartu 260 ms (easeOutCubic) di tampilan saja; mati bila kartu lebih dari 300 atau bila gerak dikurangi.
- Garis cabang menempel di sisi kartu sesuai arahnya (kiri, kanan, atas, bawah) dan memakai kurva yang sesuai.
- Mode Otomatis merapikan setelah perubahan struktur atau kartu dijatuhkan, bukan setiap gerakan tarik.
- Tata letak kanvas: fungsi `tidyLayout` (merapikan dengan menghormati posisi kasar), `computeLayout` (susun dari awal, enam arah), dan `placeNewChild` (posisi cabang baru). Dilengkapi tes acak berbenih.

### Dihapus
- Gaya kartu gelap lama dan kelas ikon yang tidak terpakai.

## [0.1.0] — 2026-09-30

Rilis pertama: kerangka yang bisa dijalankan. Tujuannya membuktikan rantai
`React → Drizzle → rusqlite → SQLite` bekerja di Windows, bukan menawarkan
aplikasi yang lengkap.

### Ditambahkan

- Lapisan database lokal SQLite dengan migrasi otomatis saat aplikasi dibuka.
- Jembatan Drizzle ORM (`sqlite-proxy`) ke Rust lewat satu Tauri command.
- `WorkspaceRepository` — satu-satunya pintu masuk UI ke data, disiapkan sebagai
  titik tempel sinkronisasi di masa depan.
- Library map: daftar, buat, ubah judul, favorit, arsip, kembalikan, duplikat
  (beserta seluruh cabang dan tag-nya), hapus.
- Outline yang bisa dibuka-tutup dengan penanda warna per cabang.
- Panel penjelasan: judul singkat, isi penjelasan, warna, dan hapus cabang.
- Halaman Pengaturan: pilih bahasa, lokasi berkas database, ringkasan isi, serta
  hapus atau pulihkan data contoh.
- Tiga bahasa antarmuka — Indonesia, Campuran, dan Inggris — dengan pilihan
  tersimpan di database.
- Data contoh "Launch My Coffee Shop" (Concept, Location, Menu, Budget, Marketing,
  masing-masing dua sub-cabang) dan "Write a Short Book".

### Catatan teknis

- Semua id berupa uuid dan setiap cabang punya kolom `version`. Dua hal ini
  disiapkan sejak awal supaya sinkronisasi antar perangkat nanti tidak memerlukan
  migrasi data yang menyakitkan.
- Satu koneksi SQLite persisten, bukan pool. Wajib, karena Drizzle mengirim
  `begin`/`commit`/`rollback` sebagai query biasa.
- `PRAGMA foreign_keys = ON` dijalankan di setiap pembukaan koneksi; tanpa itu
  `ON DELETE CASCADE` tidak berjalan.

### Belum ada

Canvas, editor rich text, pencarian, tag di antarmuka, ekspor, dan sinkronisasi.
