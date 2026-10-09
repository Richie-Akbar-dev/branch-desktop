# branch — aplikasi desktop

Ruang kerja untuk mengembangkan ide. Setiap cabang punya judul singkat dan tempat
untuk penjelasan lengkapnya. Semuanya tersimpan di laptopmu sendiri.

**Status: aplikasi sudah bisa dipakai.** Dasbor berfolder, kanvas dengan kartu yang
bisa digeser, panel penjelasan rich text, tampilan pohon, pencarian Ctrl+K, dua
pilihan bahasa, dan tema cerah/gelap. Data tersimpan di SQLite milikmu sendiri —
tanpa akun, tanpa internet.

Pintasan penting: **Ctrl+S** menampilkan status simpan di kanvas, **Ctrl+Z**
membatalkan penghapusan terakhir (map, cabang, atau folder), **Ctrl+K** membuka
pencarian. Map bisa **disematkan (pin)** supaya selalu tampil paling atas.

Belum ada: ekspor (PDF/Markdown/gambar), sinkronisasi antar perangkat, dan share link.
Ketiganya sudah punya tempat di arsitektur, tinggal dikerjakan.

---

## Menjalankan di laptop Windows

### Sekali saja — pasang perkakasnya

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Rustlang.Rustup
winget install Microsoft.VisualStudio.2022.BuildTools
```

Untuk Visual Studio Build Tools, centang **"Desktop development with C++"**. Rust di
Windows membutuhkannya untuk menautkan program. Setelah terpasang, tutup dan buka
ulang terminal, lalu pastikan:

```powershell
node --version    # 20 atau lebih baru
rustc --version   # versi terbaru apa pun
cargo --version
```

### Mengambil kodenya (sekali saja)

Repositorinya privat, jadi Git akan meminta kamu masuk — pilih masuk lewat peramban
(Windows Credential Manager), cukup sekali.

```powershell
git clone https://github.com/Richie-Akbar-dev/branch-desktop.git
```

### Setiap kali bekerja

```powershell
cd branch-desktop
npm install          # pertama kali saja, mengunduh pustaka JavaScript (± 150 MB)
npm run app          # kompilasi Rust pertama kali 3–8 menit, lalu membuka jendela aplikasi
```

Perubahan pada file React/Typescript langsung terlihat tanpa restart. Perubahan pada
file Rust (`src-tauri/`) memicu kompilasi ulang dan jendela akan dibuka ulang —
biasanya 5–20 detik.

### Memeriksa tanpa membuka aplikasi

```powershell
npm run typecheck   # periksa tipe TypeScript
npm run test:db     # uji asap database: migrasi + skema + undo, pakai SQLite asli (sql.js)
npm run preview:web # jalankan aplikasi penuh di peramban (backend Rust ditiru SQLite in-memory)
```

`preview:web` membuka aplikasi di `http://localhost:4173` dengan database contoh —
berguna untuk memeriksa tampilan (tema, dasbor, kanvas) tanpa menunggu kompilasi
Rust. Kode aplikasinya sama persis dengan yang dipakai desktop; hanya backend
IPC-nya yang ditiru (lihat `preview/mock-backend.ts`).

### Membuat installer

```powershell
npm run dist
```

Hasilnya ada di `src-tauri/target/release/bundle/nsis/branch_0.2.0_x64-setup.exe`.
Installer ini bisa kamu klik dua kali di laptop mana pun — tidak perlu memasang
Node.js, Rust, atau apa pun.

### Ikon

Sebelum build pertama, siapkan satu gambar persegi minimal 512×512 piksel, lalu:

```powershell
npm run tauri icon path\ke\gambar.png
```

Perintah itu membuat semua ukuran ikon yang dibutuhkan Windows secara otomatis.

---

## Bahasa antarmuka

Ada dua pilihan, dan bisa diganti kapan saja di **Pengaturan → Bahasa**:

| Mode | Contoh label | Untuk siapa |
|---|---|---|
| **Indonesia** (default) | Semua Peta · Kerangka · Pengaturan | Kalau kamu ingin semuanya berbahasa Indonesia |
| **Inggris** | All Maps · Outline · Settings | Kalau kamu biasa bekerja dengan perangkat lunak Inggris |

Pilihannya disimpan ke database, jadi tetap sama setelah aplikasi ditutup.

Menambah teks baru: tambahkan kunci di `src/i18n/strings.ts` pada kamus `en` lebih
dulu. TypeScript akan langsung menandai kamus `id` sebagai tidak lengkap, jadi tidak
mungkin ada label yang tertinggal tanpa terjemahan tanpa kamu sadari.

## Tema tampilan

**Pengaturan → Tema** menawarkan tiga pilihan: **Ikuti sistem** (bawaan — mengikuti
tampilan gelap/terang Windows), **Cerah**, dan **Gelap**. Pilihan disimpan ke
database; selama "Ikuti sistem" aktif, aplikasi terus mendengarkan perubahan
tampilan OS. Seluruh warna antarmuka memakai CSS variables di `src/styles.css`
(`:root` untuk cerah, `[data-theme="dark"]` untuk gelap).

---

## Repositori

Sudah ada dan **privat**:

> <https://github.com/Richie-Akbar-dev/branch-desktop>

Berisi 31 berkas, cabang `main`. Untuk mengubah visibilitasnya:
**Settings → Danger Zone → Change repository visibility**.

Bagian di bawah ini menjelaskan cara mendorong perubahan berikutnya.

### Cara cepat — pakai skrip

Pasang GitHub CLI sekali saja:

```powershell
winget install GitHub.cli
gh auth login          # pilih: GitHub.com -> HTTPS -> Login with a web browser
```

Lalu, dari dalam folder `branch-desktop`:

```powershell
.\push-to-github.ps1
```

Skrip itu membuat repositori **privat**, mendorong seluruh proyek, menambahkan
label, lalu mencetak alamatnya. Aman dijalankan berkali-kali — kalau repositorinya
sudah ada, dia hanya mendorong commit terbaru.

Untuk macOS, Linux, WSL, atau Git Bash, gunakan `push-to-github.sh`.

### Cara manual — tanpa GitHub CLI

Empat perintah, tidak perlu memasang apa pun.

**1.** Buka <https://github.com/new>, isi:

| Kolom | Isi |
|---|---|
| Repository name | `branch-desktop` |
| Description | `Local-first idea-mapping desktop app. Every branch carries its own explanation. Tauri + React + TypeScript + SQLite.` |
| Visibility | **Private** |
| Initialize this repository with | **kosongkan semuanya** |

Bagian "Initialize" harus dibiarkan kosong. Kalau kamu centang "Add a README",
GitHub akan membuat commit yang tidak ada di laptopmu, dan push pertamamu akan
ditolak.

**2.** Sambungkan dan dorong:

```powershell
cd branch-desktop
git remote add origin https://github.com/Richie-Akbar-dev/branch-desktop.git
git branch -M main
git push -u origin main
```

Saat diminta masuk, Windows akan
membuka jendela browser untuk login — itu Git Credential Manager, dan setelah
sekali kamu tidak akan diminta lagi.

**3.** Ganti nama penulis commit kalau perlu. Commit pertama dibuat dengan
identitas sementara:

```powershell
git config --global user.name "Nama Kamu"
git config --global user.email "email@kamu.com"
git commit --amend --reset-author --no-edit
git push --force-with-lease
```

### Repositori selalu privat

Kedua jalur di atas menghasilkan repositori privat. Untuk memastikannya, buka
`https://github.com/Richie-Akbar-dev/branch-desktop` dan periksa label **Private** di
sebelah judul. Kalau ternyata tertulis "Public", ubah lewat
**Settings → Danger Zone → Change repository visibility → Make private**.

`--force-with-lease` dipakai, bukan `--force`, di mana pun di dokumen ini. Bedanya
penting: kalau ada perubahan yang belum kamu lihat di server, `--force-with-lease`
akan menolak dan memberitahumu, sedangkan `--force` akan menghapusnya diam-diam.

---

## Struktur proyek

```
branch-desktop/
├─ push-to-github.ps1            buat repo privat + dorong (Windows)
├─ push-to-github.sh             versi macOS/Linux/WSL
├─ CHANGELOG.md
├─ src/                          bagian tampilan (TypeScript + React)
│  ├─ App.tsx                    kerangka UI + pintasan global (Ctrl+K/S/Z)
│  ├─ components/                Library, Canvas, Outline, DetailPanel, dialog
│  ├─ views/SettingsView.tsx     Pengaturan: bahasa, tema, lokasi data
│  ├─ state/
│  │  ├─ workspace.tsx           sumber kebenaran tunggal + undo + status simpan
│  │  └─ theme.ts                preferensi tema (system / light / dark)
│  ├─ i18n/                      kamus dua bahasa (id / en)
│  ├─ data/
│  │  ├─ types.ts                tipe domain — yang dikenal UI
│  │  ├─ repo.ts                 WorkspaceRepository, satu-satunya pintu ke data
│  │  └─ layout.ts               tata letak kanvas & pembentukan pohon
│  └─ db/
│     ├─ schema.ts               definisi tabel versi Drizzle
│     └─ client.ts               jembatan Drizzle → invoke() → Rust
└─ src-tauri/                    bagian inti (Rust)
   ├─ migrations/*.sql           skema database, append-only
   ├─ src/db.rs                  eksekutor SQL + migrasi
   └─ src/lib.rs                 titik masuk aplikasi
```

## Bagaimana data mengalir

```
  App.tsx
     │  memanggil repo.listAllMaps()
     ▼
  data/repo.ts            ← lapisan domain. UI tidak pernah melewati ini.
     │  db.select().from(maps)
     ▼
  db/client.ts            ← Drizzle menyusun SQL, lalu invoke("db_query")
     │  IPC Tauri
     ▼
  src-tauri/src/db.rs     ← rusqlite mengeksekusi SQL
     │
     ▼
  branch.db               ← file SQLite di folder data aplikasi
```

Letak file database bisa dilihat di halaman Settings nanti (`db_path`). Biasanya di
`C:\Users\<nama>\AppData\Roaming\com.branch.desktop\branch.db`.

**Kenapa Rust-nya begitu tipis?** Karena seluruh logika bisnis ada di TypeScript.
Rust hanya mengeksekusi SQL dan menangani urusan yang tidak bisa dilakukan WebView:
membuka file, menyimpan data, menulis berkas ekspor. Semakin tipis lapisan ini,
semakin jarang kamu perlu menyentuh Rust.

---

## Menambah atau mengubah tabel

1. Buat file baru di `src-tauri/migrations/`, misalnya `0002_add_share_links.sql`.
2. Daftarkan di `MIGRATIONS` dalam `src-tauri/src/db.rs`.
3. Sesuaikan `src/db/schema.ts` agar tipe Drizzle-nya cocok.

Jangan pernah menyunting migrasi yang sudah pernah jalan — tambahkan yang baru.

---

## Tempat menempelkan fitur berikutnya

Ini bagian yang paling penting untuk kamu ingat.

| Fitur yang direncanakan | Ditempel di mana | Perlu menyentuh UI? |
|---|---|---|
| Ekspor Markdown / PDF / PNG | modul baru `src/export/`, dipanggil dari `App.tsx` | ya, tombolnya |
| Tag di antarmuka | sudah ada di skema & `repo.setNodeTags` | ya, satu kontrol |
| Bahasa ketiga | tambah kamus baru di `src/i18n/strings.ts` | **tidak** |
| Tema ketiga (mis. sepia) | tambah blok variabel baru di `src/styles.css` + satu nilai `ThemePref` | **tidak** |
| **Sinkronisasi antar perangkat** | **kelas `SyncedRepository` baru di `src/data/`** | **tidak** |

Yang sudah selesai dan tidak perlu dibangun lagi: rich text editor, canvas + minimap,
dan pencarian (Ctrl+K) — ketiganya sudah berjalan di versi ini.

Baris terakhir itu inti jawabannya. UI hanya berbicara lewat `WorkspaceRepository`.
Ketika sinkronisasi ditambahkan, kamu membuat kelas baru yang membungkus
`LocalRepository`:

```
UI  →  SyncedRepository  →  LocalRepository  →  SQLite
                │
                └────→  server (antrean + WebSocket)
```

`App.tsx`, canvas, outline, dan pencarian tidak perlu diubah sama sekali. Skema
database juga sudah disiapkan: semua id berupa uuid dan setiap node punya kolom
`version`, dua hal yang wajib ada sebelum sinkronisasi bisa bekerja.

---

## Catatan pengembangan

- **StrictMode sengaja dimatikan** di `main.tsx`. Di mode pengembangan StrictMode
  menjalankan efek dua kali, sehingga penyiapan database dan pengambilan data
  berjalan ganda dan log jadi sulit dibaca.
- **Satu koneksi database, bukan pool.** Ini wajib: Drizzle mengirim `begin` /
  `commit` / `rollback` sebagai query biasa, dan itu hanya berarti kalau koneksinya
  sama terus.
- **`PRAGMA foreign_keys = ON` ada di `db.rs`.** Tanpa itu, `ON DELETE CASCADE`
  tidak berjalan dan menghapus map akan meninggalkan cabang yatim yang tak terlihat.
- **Boolean SQLite disimpan sebagai 0/1**, Drizzle yang mengurusnya.
