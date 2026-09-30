/**
 * Jembatan antara Drizzle ORM dan SQLite yang dikelola Rust.
 *
 * Cara kerjanya: Drizzle TIDAK menyentuh file database sama sekali. Drizzle hanya
 * menyusun SQL + parameter, lalu memanggil `invoke("db_query", ...)`, diteruskan ke
 * Rust (rusqlite), dan hasilnya kembali sebagai JSON.
 *
 * Dua hal yang perlu kamu ingat:
 *
 * 1. Rust menahan SATU koneksi persisten (lihat src-tauri/src/db.rs). Ini bukan
 *    detail sepele: karena koneksinya sama terus, `db.transaction(...)` dari Drizzle
 *    bekerja apa adanya — Drizzle cukup mengirim "begin", "commit", "rollback"
 *    sebagai query biasa, dan SQLite menganggapnya satu sesi yang sama.
 *
 * 2. Setiap query adalah satu perjalanan bolak-balik ke Rust (IPC). Cepat
 *    (sub-milidetik), tapi jangan dipanggil di dalam loop ketat — pakai satu query
 *    dengan `inArray()` daripada 500 query terpisah.
 */
import { invoke } from "@tauri-apps/api/core";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "./schema";

type ProxyMethod = "run" | "all" | "get" | "values";

async function sqliteProxy(
  sql: string,
  params: unknown[],
  method: ProxyMethod,
): Promise<{ rows: unknown[] }> {
  // Rust mengembalikan array-dari-array (posisional), bukan array objek.
  // Drizzle memang mencocokkan kolom berdasarkan urutan, bukan nama.
  const raw = await invoke<unknown[][]>("db_query", { sql, params });

  if (method === "run") return { rows: [] };
  // `get` mengharapkan nol atau satu baris. Mengembalikan array kosong lebih
  // aman daripada array berisi `undefined` — yang terakhir ini membuat Drizzle
  // mencoba memetakan kolom dari sesuatu yang tidak ada.
  if (method === "get") return { rows: raw.length > 0 ? [raw[0]] : [] };
  return { rows: raw };
}

export const db = drizzle(sqliteProxy, { schema });

/**
 * Membuat database jika belum ada dan menerapkan migrasi tertunda.
 * Panggil sekali di awal aplikasi, SEBELUM query apa pun, dan tunggu sampai selesai.
 * Query sebelum migrasi selesai adalah penyebab nomor satu error "no such table".
 */
export async function initDatabase(): Promise<void> {
  await invoke("db_init");
}

/** Lokasi file database di laptop, ditampilkan di halaman Settings. */
export async function databasePath(): Promise<string> {
  return invoke<string>("db_path");
}

export type DatabaseStats = { maps: number; nodes: number; tags: number };

/** Ringkasan isi database, ditampilkan di halaman Settings. */
export async function databaseStats(): Promise<DatabaseStats> {
  return invoke<DatabaseStats>("db_stats");
}
