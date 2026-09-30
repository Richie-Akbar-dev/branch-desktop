//! Titik masuk aplikasi desktop.
//!
//! Ada dua hal yang sengaja TIDAK ada di sini, dan itu keputusan:
//!
//! 1. Tidak ada server HTTP. Aplikasi ini berbicara langsung ke database lokal,
//!    jadi tidak ada port yang dibuka dan tidak ada proses latar yang perlu dijaga.
//!
//! 2. Tidak ada kata sandi atau sesi. Untuk pemakaian satu orang di satu laptop,
//!    autentikasi hanya menambah gesekan tanpa menambah keamanan — file database
//!    sudah terlindungi oleh akun Windows kamu.
//!
//! Keduanya adalah tambahan yang nanti ditempel di batas `WorkspaceRepository`,
//! bukan sesuatu yang perlu disiapkan sekarang.

mod db;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .setup(|app| {
            // Data disimpan di folder aplikasi milik pengguna, bukan di sebelah .exe.
            // Folder Program Files tidak bisa ditulis tanpa hak admin.
            let directory = app
                .path()
                .app_data_dir()
                .map_err(|error| format!("gagal menemukan folder data: {error}"))?;

            std::fs::create_dir_all(&directory)
                .map_err(|error| format!("gagal membuat folder data: {error}"))?;

            let database = db::open(directory.join("branch.db"))?;

            // Migrasi dijalankan saat aplikasi dibuka, bukan saat pertama kali
            // ada query. Lebih baik gagal di sini dengan pesan jelas daripada
            // gagal di tengah pengguna sedang menulis ide.
            {
                let conn = database
                    .conn
                    .lock()
                    .map_err(|_| "koneksi database tidak bisa diakses".to_string())?;
                let applied = db::migrate(&conn)?;
                if applied > 0 {
                    println!("branch: {applied} migrasi diterapkan");
                }
            }

            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db::db_query,
            db::db_init,
            db::db_path,
            db::db_stats,
        ])
        .run(tauri::generate_context!())
        .expect("branch gagal dijalankan");
}
