//! Lapisan database: SQLite lewat rusqlite, dijembatani ke Drizzle ORM.
//!
//! Peran file ini sangat sempit dan itu disengaja: dia hanya mengeksekusi SQL yang
//! sudah disusun Drizzle. Tidak ada logika bisnis di sini. Artinya, kalau nanti kamu
//! menambahkan sinkronisasi, tempatnya BUKAN di file ini.

use rusqlite::{params_from_iter, types::Value, Connection};
use serde_json::{Map, Value as Json};
use std::{path::PathBuf, sync::Mutex, time::SystemTime};

/// Migrasi tertanam di dalam binary. Tidak ada file .sql yang perlu ikut dikirim.
/// Urutan array ini adalah urutan penerapannya.
const MIGRATIONS: &[(&str, &str)] = &[
    (
        "0001_initial",
        include_str!("../migrations/0001_initial.sql"),
    ),
    (
        // Folder untuk dasbor, plus dua penanda pada cabang: `pinned` (kartu
        // yang sudah ditarik pengguna) dan `body_hidden` (penjelasan yang
        // disembunyikan tanpa menyembunyikan cabangnya).
        "0002_folders_and_flags",
        include_str!("../migrations/0002_folders_and_flags.sql"),
    ),
    (
        // Warna map di dasbor. Ditambahkan setelah skema React memakainya —
        // tanpa ini setiap penyimpanan map gagal: "no such column: color".
        "0003_maps_color",
        include_str!("../migrations/0003_maps_color.sql"),
    ),
    (
        // Waktu terakhir map dibuka, dipakai untuk mengurutkan dasbor.
        "0004_maps_last_opened",
        include_str!("../migrations/0004_maps_last_opened.sql"),
    ),
];

/// Koneksi tunggal yang hidup selama aplikasi berjalan.
///
/// Kenapa satu koneksi dan bukan pool? Karena Drizzle mengirim `begin` / `commit` /
/// `rollback` sebagai query biasa. Kalau setiap query memakai koneksi berbeda,
/// transaksi itu tidak akan berarti apa-apa. Satu koneksi persisten membuat
/// `db.transaction()` di sisi TypeScript bekerja tanpa penyesuaian.
pub struct Db {
    pub conn: Mutex<Connection>,
    pub path: PathBuf,
}

/// Membuka database dan menyiapkan setelan yang wajib.
pub fn open(path: PathBuf) -> Result<Db, String> {
    let conn = Connection::open(&path).map_err(|error| format!("gagal membuka database: {error}"))?;

    // PRAGMA foreign_keys itu PER KONEKSI dan mati secara bawaan. Tanpa baris ini,
    // `ON DELETE CASCADE` tidak jalan — menghapus map akan meninggalkan cabang
    // yatim yang tak terlihat tapi terus tumbuh.
    conn.execute_batch(
        "PRAGMA foreign_keys = ON;
         PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;",
    )
    .map_err(|error| format!("gagal menyiapkan pragma: {error}"))?;

    Ok(Db {
        conn: Mutex::new(conn),
        path,
    })
}

/// Menerapkan migrasi yang belum pernah dijalankan.
///
/// Dicatat di tabel `schema_migrations`, jadi aman dipanggil berkali-kali dan
/// tidak akan menjalankan ulang migrasi lama.
pub fn migrate(conn: &Connection) -> Result<usize, String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version    TEXT PRIMARY KEY NOT NULL,
            applied_at INTEGER NOT NULL
         );",
    )
    .map_err(|error| format!("gagal membuat tabel migrasi: {error}"))?;

    let mut applied = 0usize;

    for (version, sql) in MIGRATIONS {
        let already: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = ?1)",
                [version],
                |row| row.get(0),
            )
            .map_err(|error| format!("gagal membaca status migrasi: {error}"))?;

        if already {
            continue;
        }

        // Satu migrasi = satu transaksi. Kalau gagal di tengah, tidak ada tabel
        // setengah jadi yang tertinggal di database pengguna.
        conn.execute_batch("BEGIN")
            .map_err(|error| format!("gagal membuka transaksi: {error}"))?;

        if let Err(error) = conn.execute_batch(sql) {
            let _ = conn.execute_batch("ROLLBACK");
            return Err(format!("migrasi {version} gagal: {error}"));
        }

        let stamp = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .map(|duration| duration.as_millis() as i64)
            .unwrap_or(0);

        if let Err(error) = conn.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (?1, ?2)",
            rusqlite::params![version, stamp],
        ) {
            let _ = conn.execute_batch("ROLLBACK");
            return Err(format!("gagal mencatat migrasi {version}: {error}"));
        }

        if let Err(error) = conn.execute_batch("COMMIT") {
            let _ = conn.execute_batch("ROLLBACK");
            return Err(format!("gagal menyimpan migrasi {version}: {error}"));
        }

        applied += 1;
    }

    Ok(applied)
}

// --------------------------------------------------------------- Konversi

fn json_to_sql(value: &Json) -> Value {
    match value {
        Json::Null => Value::Null,
        // Drizzle menyimpan boolean sebagai 0/1 di SQLite, tapi kita terima
        // keduanya supaya query manual dari halaman Settings tetap bekerja.
        Json::Bool(flag) => Value::Integer(i64::from(*flag)),
        Json::Number(number) => match number.as_i64() {
            Some(integer) => Value::Integer(integer),
            None => Value::Real(number.as_f64().unwrap_or(0.0)),
        },
        Json::String(text) => Value::Text(text.clone()),
        other => Value::Text(other.to_string()),
    }
}

fn sql_to_json(value: Value) -> Json {
    match value {
        Value::Null => Json::Null,
        Value::Integer(integer) => Json::from(integer),
        Value::Real(float) => Json::from(float),
        Value::Text(text) => Json::from(text),
        // BLOB tidak kita pakai untuk sekarang. Kalau nanti menyimpan gambar di
        // dalam database, ubah ini menjadi base64 string.
        Value::Blob(bytes) => Json::Array(bytes.into_iter().map(Json::from).collect()),
    }
}

// ---------------------------------------------------------------- Perintah

/// Menjalankan satu query dan mengembalikan baris sebagai array POSISIONAL.
///
/// Drizzle mencocokkan kolom berdasarkan urutan, bukan nama — jadi kita tidak
/// mengembalikan objek. Mengembalikan objek justru akan menghasilkan nilai yang
/// tertukar secara diam-diam, dan itu jenis bug yang paling lama dicari.
#[tauri::command]
pub fn db_query(
    db: tauri::State<'_, Db>,
    sql: String,
    params: Vec<Json>,
) -> Result<Vec<Vec<Json>>, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "koneksi database sedang tidak bisa diakses".to_string())?;

    let mut statement = conn
        .prepare(&sql)
        .map_err(|error| format!("SQL tidak valid: {error}\nQuery: {sql}"))?;

    let column_count = statement.column_count();
    let bound: Vec<Value> = params.iter().map(json_to_sql).collect();

    let mut rows = statement
        .query(params_from_iter(bound.iter()))
        .map_err(|error| format!("gagal menjalankan query: {error}\nQuery: {sql}"))?;

    // Untuk INSERT/UPDATE/DELETE, column_count = 0 dan loop ini tidak berjalan —
    // tapi tetap mengeksekusi pernyataannya saat `next()` dipanggil.
    let mut result: Vec<Vec<Json>> = Vec::new();
    while let Some(row) = rows
        .next()
        .map_err(|error| format!("gagal membaca hasil: {error}"))?
    {
        let mut record = Vec::with_capacity(column_count);
        for index in 0..column_count {
            let value = row
                .get::<usize, Value>(index)
                .map_err(|error| format!("gagal membaca kolom {index}: {error}"))?;
            record.push(sql_to_json(value));
        }
        result.push(record);
    }

    Ok(result)
}

/// Menerapkan migrasi. Dipanggil sekali oleh aplikasi sebelum query pertama.
#[tauri::command]
pub fn db_init(db: tauri::State<'_, Db>) -> Result<usize, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "koneksi database sedang tidak bisa diakses".to_string())?;
    migrate(&conn)
}

/// Lokasi file database, ditampilkan di halaman Settings supaya kamu bisa
/// mencadangkan datanya secara manual.
#[tauri::command]
pub fn db_path(db: tauri::State<'_, Db>) -> String {
    db.path.to_string_lossy().to_string()
}

/// Ringkasan isi database — dipakai halaman Settings untuk pengembangan.
#[tauri::command]
pub fn db_stats(db: tauri::State<'_, Db>) -> Result<Json, String> {
    let conn = db
        .conn
        .lock()
        .map_err(|_| "koneksi database sedang tidak bisa diakses".to_string())?;

    let count = |table: &str| -> Result<i64, String> {
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |row| row.get(0))
            .map_err(|error| format!("gagal menghitung {table}: {error}"))
    };

    let mut stats = Map::new();
    stats.insert("maps".into(), Json::from(count("maps")?));
    stats.insert("nodes".into(), Json::from(count("nodes")?));
    stats.insert("tags".into(), Json::from(count("tags")?));
    Ok(Json::Object(stats))
}
