-- branch — folder dan penanda kartu.
--
-- Aturan yang sama seperti migrasi pertama: file ini APPEND-ONLY. Jangan pernah
-- menyuntingnya setelah pernah dijalankan di laptopmu.
--
-- Tiga hal yang ditambahkan di sini, semuanya berasal dari keputusan di prototipe:
--   1. tabel `folders`      -> pengelompokan map di dasbor
--   2. `maps.folder_id`     -> menyambungkan map ke foldernya
--   3. `nodes.pinned`       -> kartu yang sudah ditarik pengguna tidak
--                              dikembalikan oleh tata letak otomatis
--   4. `nodes.body_hidden`  -> menyembunyikan PENJELASAN saja, tanpa
--                              menyembunyikan cabang di bawahnya

CREATE TABLE IF NOT EXISTS folders (
  id         TEXT PRIMARY KEY NOT NULL,
  name       TEXT NOT NULL,
  color      TEXT NOT NULL DEFAULT '#8b8b8b',
  parent_id  TEXT REFERENCES folders (id) ON DELETE CASCADE,
  sort_order REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS folders_parent_idx ON folders (parent_id);

-- SQLite mengizinkan menambah kolom ber-REFERENCES hanya bila nilai bawaannya
-- NULL. Keduanya di bawah ini memenuhi syarat itu.
ALTER TABLE maps ADD COLUMN folder_id TEXT REFERENCES folders (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS maps_folder_idx ON maps (folder_id);

ALTER TABLE nodes ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE nodes ADD COLUMN body_hidden INTEGER NOT NULL DEFAULT 0;
