/**
 * branch — skema database lokal (SQLite).
 *
 * Catatan desain penting:
 * Semua id memakai TEXT (uuid) yang dibuat di sisi aplikasi, BUKAN auto-increment.
 * Alasannya bukan gaya-gayaan: kalau nanti kamu menambahkan sinkronisasi antar
 * perangkat, id yang dibuat perangkat tidak akan pernah bentrok. Auto-increment
 * akan hancur begitu dua laptop membuat baris secara offline.
 *
 * Kolom `version` dipakai untuk deteksi konflik saat sinkronisasi diaktifkan.
 *
 * Catatan tipe: waktu disimpan sebagai milidetik Unix (INTEGER) dan dibaca sebagai
 * `number`, bukan `Date`. Alasannya jarak yang harus ditempuh data ini nanti:
 * lewat IPC Tauri lalu lewat jaringan saat sinkronisasi. Angka lewat di keduanya
 * tanpa perlu diubah bentuk, sedangkan `Date` harus diserialisasi di setiap batas.
 */
import { sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Folder = pengelompokan map di dasbor.
 * `parentId` mendukung folder bersarang; null berarti folder tingkat atas.
 */
export const folders = sqliteTable(
  "folders",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    color: text("color").notNull().default("#8b8b8b"),
    parentId: text("parent_id"),
    sortOrder: real("sort_order").notNull().default(0),
    createdAt: integer("created_at", { mode: "number" }).notNull(),
    updatedAt: integer("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [index("folders_parent_idx").on(table.parentId)],
);

/** Map = satu kanvas mind map. */
export const maps = sqliteTable(
  "maps",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    /** Ringkasan singkat yang tampil di kartu library. */
    summary: text("summary").notNull().default(""),
    isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
    isArchived: integer("is_archived", { mode: "boolean" }).notNull().default(false),
    /** true untuk map contoh ("Launch My Coffee Shop"), supaya bisa dibedakan. */
    isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
    /** Folder induknya. null = berada di akar dasbor. */
    folderId: text("folder_id"),
    /** Warna map di dasbor. null = pakai abu-abu bawaan. */
    color: text("color"),
    /** Kapan map terakhir dibuka. Dipakai untuk mengurutkan dasbor. */
    lastOpenedAt: integer("last_opened_at", { mode: "number" }).notNull().default(0),
    createdAt: integer("created_at", { mode: "number" }).notNull(),
    updatedAt: integer("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("maps_updated_at_idx").on(table.updatedAt),
    index("maps_flags_idx").on(table.isArchived, table.isFavorite),
  ],
);

/**
 * Node = satu cabang ide.
 * `title`  = inti ide yang singkat.
 * `body`   = penjelasan lengkap (rich text, disimpan sebagai HTML yang sudah disanitasi).
 * `parentId` null berarti node ini adalah ide pusat.
 */
export const nodes = sqliteTable(
  "nodes",
  {
    id: text("id").primaryKey(),
    mapId: text("map_id")
      .notNull()
      .references(() => maps.id, { onDelete: "cascade" }),
    parentId: text("parent_id", { mode: "text" }),
    title: text("title").notNull().default(""),
    body: text("body").notNull().default(""),
    /** Warna cabang, mis. "#7c9cff". Kosong = ikut warna induk. */
    color: text("color"),
    /** Posisi di kanvas. */
    x: real("x").notNull().default(0),
    y: real("y").notNull().default(0),
    /** Urutan tampil di outline view. */
    sortOrder: real("sort_order").notNull().default(0),
    /** true = cabang di BAWAH kartu ini disembunyikan. */
    isCollapsed: integer("is_collapsed", { mode: "boolean" }).notNull().default(false),
    /** true = hanya judul yang tampil; penjelasan di dalam kartu disembunyikan. */
    bodyHidden: integer("body_hidden", { mode: "boolean" }).notNull().default(false),
    /** true = kartu sudah ditarik pengguna, jadi tata letak otomatis tidak menyentuhnya. */
    pinned: integer("pinned", { mode: "boolean" }).notNull().default(false),
    version: integer("version").notNull().default(1),
    createdAt: integer("created_at", { mode: "number" }).notNull(),
    updatedAt: integer("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("nodes_map_idx").on(table.mapId),
    index("nodes_parent_idx").on(table.parentId),
    index("nodes_sort_idx").on(table.mapId, table.sortOrder),
  ],
);

export const tags = sqliteTable("tags", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("#8b8b8b"),
  createdAt: integer("created_at", { mode: "number" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const nodeTags = sqliteTable(
  "node_tags",
  {
    nodeId: text("node_id")
      .notNull()
      .references(() => nodes.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.nodeId, table.tagId] })],
);

/** Tempat preferensi kecil: tema, tampilan terakhir, dsb. */
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type FolderRow = typeof folders.$inferSelect;
export type NewFolderRow = typeof folders.$inferInsert;
export type MapRow = typeof maps.$inferSelect;
export type NewMapRow = typeof maps.$inferInsert;
export type NodeRow = typeof nodes.$inferSelect;
export type NewNodeRow = typeof nodes.$inferInsert;
export type TagRow = typeof tags.$inferSelect;
