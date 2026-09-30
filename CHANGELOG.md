# Changelog

Semua perubahan penting pada proyek ini dicatat di sini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/),
dan proyek ini memakai [Semantic Versioning](https://semver.org/lang/id/).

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
