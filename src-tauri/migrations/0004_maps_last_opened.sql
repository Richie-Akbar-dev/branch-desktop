-- branch — waktu terakhir sebuah map dibuka.
--
-- Dipakai untuk mengurutkan dasbor: map yang paling baru dibuka tampil paling atas.
-- File ini APPEND-ONLY. Jangan pernah menyuntingnya setelah pernah dijalankan.

ALTER TABLE maps ADD COLUMN last_opened_at INTEGER NOT NULL DEFAULT 0;

-- Map yang sudah ada belum pernah tercatat dibukanya, jadi pakai waktu dibuat.
UPDATE maps SET last_opened_at = created_at;

CREATE INDEX IF NOT EXISTS maps_last_opened_idx ON maps (last_opened_at);
