-- branch — warna map di dasbor.
--
-- Warna map sudah dipakai sejak prototipe v4 (kartu di dasbor mengambil warna
-- map), tetapi kolomnya belum pernah ditambahkan ke skema database. Tanpa
-- kolom ini setiap penyimpanan map gagal dengan "no such column: color".
--
-- Ditulis sebagai migrasi BARU, bukan dengan menyunting 0002: berkas migrasi
-- bersifat append-only. Kalau 0002 sudah pernah dijalankan di laptopmu,
-- menyuntingnya berarti perubahan ini tidak akan pernah sampai ke database itu.
ALTER TABLE maps ADD COLUMN color TEXT;
