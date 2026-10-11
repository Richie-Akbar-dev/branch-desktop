#Requires -Version 5.1
<#
.SYNOPSIS
    Membuat repositori PRIVAT di GitHub lalu mendorong proyek branch ke sana.

.DESCRIPTION
    Skrip ini aman dijalankan berkali-kali. Kalau repositorinya sudah ada,
    skrip tidak akan membuat yang baru — hanya mendorong commit terbaru.

    Repositori selalu dibuat PRIVAT. Tidak ada opsi untuk membuatnya publik.

.EXAMPLE
    .\push-to-github.ps1
    Membuat repo "branch-desktop" milik akunmu yang sedang aktif di gh.

.EXAMPLE
    .\push-to-github.ps1 -RepoName "branch-ide" -Username "nama-akun"
#>
param(
    [string]$RepoName = "branch-desktop",
    [string]$Username = "",
    [string]$Description = "Local-first idea-mapping desktop app. Every branch carries its own explanation. Tauri + React + TypeScript + SQLite."
)

$ErrorActionPreference = "Stop"

function Tulis($pesan, $warna = "Gray") { Write-Host $pesan -ForegroundColor $warna }
function Gagal($pesan) {
    Write-Host ""
    Write-Host "  GAGAL: $pesan" -ForegroundColor Red
    Write-Host ""
    exit 1
}

Write-Host ""
Tulis "  branch — dorong ke GitHub (privat)" "White"
Tulis "  ----------------------------------"

# ---------------------------------------------------------------- 1. Git
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Gagal "git tidak ditemukan. Pasang dulu:  winget install Git.Git"
}
Tulis "  [1/5] git ditemukan" "Green"

# ----------------------------------------------------------- 2. gh (CLI)
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host ""
    Tulis "  GitHub CLI (gh) tidak terpasang." "Yellow"
    Tulis "  Itu perkakas yang membuat repositori otomatis dari terminal." "Yellow"
    Write-Host ""
    Tulis "  Pasang dengan perintah ini, lalu jalankan skrip ini lagi:" "White"
    Write-Host "      winget install GitHub.cli" -ForegroundColor Cyan
    Write-Host "      gh auth login" -ForegroundColor Cyan
    Write-Host ""
    Tulis "  Atau kerjakan manual tanpa gh — lihat bagian 'Tanpa GitHub CLI'" "White"
    Tulis "  di README.md, langkahnya hanya empat perintah." "White"
    Write-Host ""
    exit 1
}
Tulis "  [2/5] gh ditemukan" "Green"

# ---------------------------------------------------- 3. Status login gh
$status = gh auth status 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Tulis "  Kamu belum masuk ke GitHub." "Yellow"
    Write-Host ""
    Tulis "  Jalankan dulu:" "White"
    Write-Host "      gh auth login" -ForegroundColor Cyan
    Write-Host ""
    Tulis "  Pilih: GitHub.com -> HTTPS -> Login with a web browser." "White"
    Write-Host ""
    exit 1
}

if ([string]::IsNullOrWhiteSpace($Username)) {
    $Username = (gh api user --jq ".login" 2>$null)
    if ([string]::IsNullOrWhiteSpace($Username)) {
        Gagal "tidak bisa membaca nama akunmu. Jalankan dengan -Username 'nama-akun'."
    }
}
Tulis "  [3/5] masuk sebagai: $Username" "Green"

# ------------------------------------------------- 4. Pastikan repo git siap
# Folder .git saja tidak cukup sebagai bukti: kalau isinya rusak atau sebagian
# hilang, git akan gagal di langkah berikutnya dengan pesan yang membingungkan.
# Jadi kita tanyakan langsung ke git apakah dia mengenali folder ini.
git rev-parse --git-dir 2>$null | Out-Null
$repoSehat = ($LASTEXITCODE -eq 0) -and (Test-Path ".git")

if (-not $repoSehat) {
    # Folder .git yang tidak bisa dibaca TIDAK dihapus otomatis: di sana ada
    # seluruh riwayat commit. Hentikan skrip dan biarkan pengguna memutuskan.
    if (Test-Path ".git") {
        Gagal "folder .git ada tapi git tidak bisa membacanya. Skrip tidak menghapusnya supaya riwayatmu aman.
  Periksa dengan:  git status
  Perbaiki atau pindahkan folder .git secara manual, lalu jalankan skrip ini lagi."
    }
    Tulis "  [4/5] belum ada repositori git — menyiapkan sekarang" "Yellow"

    $namaGit  = git config --global user.name
    $emailGit = git config --global user.email
    if ([string]::IsNullOrWhiteSpace($namaGit) -or [string]::IsNullOrWhiteSpace($emailGit)) {
        Gagal @"
git belum tahu siapa kamu. Jalankan dua perintah ini dulu:

      git config --global user.name "Nama Kamu"
      git config --global user.email "email@kamu.com"

Gunakan email yang sama dengan akun GitHub-mu, supaya kontribusimu terhitung.
"@
    }

    git init -b main | Out-Null
    git add -A
    git commit -m "feat: kerangka aplikasi desktop branch (Tauri + React + SQLite)" | Out-Null
    if ($LASTEXITCODE -ne 0) { Gagal "commit gagal." }
    Tulis "        commit pertama dibuat" "Green"
} else {
    $kotor = git status --porcelain
    if ($kotor) {
        Tulis "  [4/5] ada perubahan yang belum di-commit — mencatatnya" "Yellow"
        git add -A
        git commit -m "chore: perbarui berkas sebelum didorong ke GitHub" | Out-Null
    } else {
        Tulis "  [4/5] repositori git siap, tidak ada perubahan tertunda" "Green"
    }
}

# ------------------------------------------------------- 5. Buat + dorong
$sudahAda = $false
try {
    gh repo view "$Username/$RepoName" --json name 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $sudahAda = $true }
} catch { $sudahAda = $false }

if ($sudahAda) {
    Tulis "  [5/5] repositori sudah ada — mendorong commit terbaru" "Yellow"

    $remotes = git remote
    if ($remotes -notcontains "origin") {
        git remote add origin "https://github.com/$Username/$RepoName.git"
    }
    git push -u origin main
    if ($LASTEXITCODE -ne 0) { Gagal "push ditolak. Cek apakah kamu punya hak tulis ke repo itu." }
} else {
    Tulis "  [5/5] membuat repositori PRIVAT baru…" "Yellow"

    gh repo create $RepoName `
        --private `
        --source . `
        --remote origin `
        --description $Description `
        --push

    if ($LASTEXITCODE -ne 0) { Gagal "pembuatan repositori gagal." }
}

# Label supaya repositorinya mudah ditemukan di daftar repo-mu nanti.
gh repo edit "$Username/$RepoName" `
    --add-topic tauri `
    --add-topic react `
    --add-topic typescript `
    --add-topic sqlite `
    --add-topic drizzle-orm `
    --add-topic mindmap `
    --add-topic local-first 2>$null | Out-Null

$url = "https://github.com/$Username/$RepoName"

Write-Host ""
Tulis "  Selesai." "Green"
Write-Host ""
Tulis "  Alamat repositori:" "White"
Write-Host "      $url" -ForegroundColor Cyan
Write-Host ""
Tulis "  Pastikan tertulis 'Private' di sebelah nama repositori saat halaman itu" "White"
Tulis "  terbuka. Kalau tertulis 'Public', ubah sekarang di:" "White"
Write-Host "      $url/settings" -ForegroundColor Cyan
Tulis "      -> Danger Zone -> Change repository visibility -> Make private" "White"
Write-Host ""
