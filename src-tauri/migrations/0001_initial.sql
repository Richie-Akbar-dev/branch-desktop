-- branch — skema awal.
--
-- Aturan: file migrasi bersifat APPEND-ONLY. Jangan pernah menyunting file ini
-- setelah pernah dijalankan di laptopmu. Tambahkan file bernomor baru
-- (0002_xxx.sql, 0003_xxx.sql) dan Rust akan menerapkannya berurutan.
--
-- Catatan: semua id adalah TEXT (uuid) yang dibuat aplikasi, bukan autoincrement.
-- Ini disiapkan agar sinkronisasi antar perangkat nanti tidak pernah bentrok id.

CREATE TABLE IF NOT EXISTS maps (
  id          TEXT PRIMARY KEY NOT NULL,
  title       TEXT NOT NULL,
  summary     TEXT NOT NULL DEFAULT '',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  is_sample   INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS maps_updated_at_idx ON maps (updated_at);
CREATE INDEX IF NOT EXISTS maps_flags_idx ON maps (is_archived, is_favorite);

CREATE TABLE IF NOT EXISTS nodes (
  id           TEXT PRIMARY KEY NOT NULL,
  map_id       TEXT NOT NULL REFERENCES maps (id) ON DELETE CASCADE,
  parent_id    TEXT REFERENCES nodes (id) ON DELETE CASCADE,
  title        TEXT NOT NULL DEFAULT '',
  body         TEXT NOT NULL DEFAULT '',
  color        TEXT,
  x            REAL NOT NULL DEFAULT 0,
  y            REAL NOT NULL DEFAULT 0,
  sort_order   REAL NOT NULL DEFAULT 0,
  is_collapsed INTEGER NOT NULL DEFAULT 0,
  version      INTEGER NOT NULL DEFAULT 1,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS nodes_map_idx ON nodes (map_id);
CREATE INDEX IF NOT EXISTS nodes_parent_idx ON nodes (parent_id);
CREATE INDEX IF NOT EXISTS nodes_sort_idx ON nodes (map_id, sort_order);

CREATE TABLE IF NOT EXISTS tags (
  id         TEXT PRIMARY KEY NOT NULL,
  name       TEXT NOT NULL UNIQUE,
  color      TEXT NOT NULL DEFAULT '#8b8b8b',
  created_at INTEGER NOT NULL DEFAULT (unixepoch() * 1000)
);

CREATE TABLE IF NOT EXISTS node_tags (
  node_id TEXT NOT NULL REFERENCES nodes (id) ON DELETE CASCADE,
  tag_id  TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (node_id, tag_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
