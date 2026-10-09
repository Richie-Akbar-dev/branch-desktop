-- branch — pin map di dasbor.
--
-- Aturan yang sama seperti migrasi sebelumnya: file ini APPEND-ONLY. Jangan
-- pernah menyuntingnya setelah pernah dijalankan di laptopmu.
--
-- Fitur "favorit" diganti menjadi "pin": map yang disematkan selalu tampil
-- paling atas di dasbor. Nilai lama di `is_favorite` disalin ke kolom baru
-- supaya tidak ada data pengguna yang hilang.
--
-- Kolom `is_favorite` dan `is_archived` tetap ada di tabel (migrasi SQLite
-- tidak pernah menghapus kolom), tetapi aplikasi tidak memakainya lagi.

ALTER TABLE maps ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0;
UPDATE maps SET is_pinned = 1 WHERE is_favorite = 1;
