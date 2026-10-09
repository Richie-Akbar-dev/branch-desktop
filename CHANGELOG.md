# Changelog

Semua perubahan penting pada proyek ini dicatat di sini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/),
dan proyek ini memakai [Semantic Versioning](https://semver.org/lang/id/).

## [0.2.0] — 2026-10-09

### Ditambahkan

- **Tema cerah & gelap** di Pengaturan → Tema: Ikuti sistem (bawaan), Cerah,
  atau Gelap. Selama "Ikuti sistem" aktif, aplikasi mengikuti tampilan Windows.
- **Pin map** menggantikan favorit: map yang disematkan selalu tampil paling
  atas di dasbor, dengan penanda 📌 di kartunya.
- **Ctrl+Z membatalkan penghapusan** map, cabang (beserta turunannya), dan
  folder — termasuk tag dan posisi kartunya. Sampai 50 langkah.
- **Ctrl+S dan indikator simpan** di pojok kanan atas kanvas: setiap penulisan
  ke database sekarang terpantau; kegagalan dilaporkan, bukan ditelan diam-diam.
- **Ganti nama langsung di kartu**: map yang baru dibuat langsung masuk mode
  ganti nama dengan kursor siap di judulnya (seperti file explorer). Menu
  "Ganti nama" juga memakai cara ini, bukan lagi dialog.
- **Tab folder sebagai tujuan drag** — seret kartu map ke tab folder (atau ke
  "Semua Peta") untuk memindahkannya; ada tombol ＋ untuk membuat folder baru.

### Diubah

- Bahasa menjadi dua pilihan: **Indonesia (bawaan) dan Inggris**. Mode Campuran
  dihapus; pengaturan lama "mix" otomatis kembali ke Indonesia.
- Penghapusan berjalan langsung tanpa dialog konfirmasi — Ctrl+Z menjadi
  jaring pengamannya.
- Judul map tidak lagi dipaksa "Tanpa judul" saat dikosongkan di tengah
  mengetik; perapihan terjadi hanya saat kotak kehilangan fokus.
- Garis penghubung kanvas mengikuti posisi kartu, tidak lagi dipatok 4000×3000
  piksel — kartu bisa digeser ke mana pun tanpa kehilangan garisnya.
- Tanggal di dasbor mengikuti bahasa antarmuka, tidak lagi selalu Indonesia.

### Dihapus

- Fitur **arsip** dan **favorit** (digantikan pin). Kolom `is_archived` dan
  `is_favorite` tetap ada di database karena migrasi bersifat append-only;
  migrasi `0004_maps_pinned` menyalin nilai favorit lama ke `is_pinned`.
- Sisa kode mati: pencarian versi SQL di repo (pencarian UI memakai versi
  in-memory), data contoh (`seed`), perintah Rust `db_stats`, fungsi duplikat
  `roots()`/`descendants()`, dan state dasbor yang tidak lagi punya UI.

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
