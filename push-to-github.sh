#!/usr/bin/env bash
# Membuat repositori PRIVAT di GitHub lalu mendorong proyek branch ke sana.
#
# Versi ini untuk macOS, Linux, WSL, atau Git Bash di Windows.
# Padanannya untuk PowerShell: push-to-github.ps1
#
# Aman dijalankan berkali-kali. Kalau repositorinya sudah ada, skrip ini hanya
# mendorong commit terbaru. Selalu privat — tidak ada opsi untuk publik.

set -euo pipefail

REPO_NAME="${REPO_NAME:-branch-desktop}"
DESCRIPTION="${DESCRIPTION:-Local-first idea-mapping desktop app. Every branch carries its own explanation. Tauri + React + TypeScript + SQLite.}"
USERNAME="${GITHUB_USER:-}"

merah() { printf '\033[31m%s\033[0m\n' "$1"; }
hijau() { printf '\033[32m%s\033[0m\n' "$1"; }
kuning() { printf '\033[33m%s\033[0m\n' "$1"; }
cyan() { printf '\033[36m%s\033[0m\n' "$1"; }

gagal() {
  echo
  merah "  GAGAL: $1"
  echo
  exit 1
}

echo
echo "  branch — dorong ke GitHub (privat)"
echo "  ----------------------------------"

# ---------------------------------------------------------------- 1. Git
command -v git >/dev/null 2>&1 || gagal "git tidak ditemukan. Pasang dulu: https://git-scm.com/downloads"
hijau "  [1/5] git ditemukan"

# --------------------------------------------------------------- 2. gh CLI
if ! command -v gh >/dev/null 2>&1; then
  echo
  kuning "  GitHub CLI (gh) tidak terpasang."
  kuning "  Itu perkakas yang membuat repositori otomatis dari terminal."
  echo
  echo "  Pasang, lalu jalankan skrip ini lagi:"
  echo "      macOS   :  brew install gh"
  echo "      Ubuntu  :  sudo apt install gh"
  echo "      Windows :  winget install GitHub.cli"
  cyan "      gh auth login"
  echo
  echo "  Atau kerjakan manual tanpa gh — lihat bagian 'Tanpa GitHub CLI'"
  echo "  di README.md, langkahnya hanya empat perintah."
  echo
  exit 1
fi
hijau "  [2/5] gh ditemukan"

# -------------------------------------------------------- 3. Status login
if ! gh auth status >/dev/null 2>&1; then
  echo
  kuning "  Kamu belum masuk ke GitHub."
  echo
  echo "  Jalankan dulu:"
  cyan "      gh auth login"
  echo
  echo "  Pilih: GitHub.com -> HTTPS -> Login with a web browser."
  echo
  exit 1
fi

if [ -z "$USERNAME" ]; then
  USERNAME="$(gh api user --jq .login 2>/dev/null || true)"
  [ -n "$USERNAME" ] || gagal "tidak bisa membaca nama akunmu. Jalankan dengan GITHUB_USER=nama-akun $0"
fi
hijau "  [3/5] masuk sebagai: $USERNAME"

# -------------------------------------------- 4. Pastikan repositori git siap
# Folder .git saja tidak cukup sebagai bukti: kalau isinya rusak atau sebagian
# hilang, git akan gagal di langkah berikutnya dengan pesan yang membingungkan.
# Jadi kita tanyakan langsung ke git apakah dia mengenali folder ini.
if git rev-parse --git-dir >/dev/null 2>&1 && [ -d .git ]; then
  REPO_SEHAT=1
else
  REPO_SEHAT=0
fi

if [ "$REPO_SEHAT" -eq 0 ]; then
  # Folder .git yang tidak bisa dibaca TIDAK dihapus otomatis: di sana ada
  # seluruh riwayat commit. Hentikan skrip dan biarkan pengguna memutuskan.
  if [ -d .git ]; then
    gagal "folder .git ada tapi git tidak bisa membacanya. Skrip tidak menghapusnya supaya riwayatmu aman.
  Periksa dengan:  git status
  Perbaiki atau pindahkan folder .git secara manual, lalu jalankan skrip ini lagi."
  fi
  kuning "  [4/5] belum ada repositori git — menyiapkan sekarang"

  if [ -z "$(git config --global user.name || true)" ] || [ -z "$(git config --global user.email || true)" ]; then
    gagal "git belum tahu siapa kamu.

      git config --global user.name \"Nama Kamu\"
      git config --global user.email \"email@kamu.com\"

  Gunakan email yang sama dengan akun GitHub-mu, supaya kontribusimu terhitung."
  fi

  git init -q -b main
  git add -A
  git commit -q -m "feat: kerangka aplikasi desktop branch (Tauri + React + SQLite)"
  hijau "        commit pertama dibuat"
else
  if [ -n "$(git status --porcelain)" ]; then
    kuning "  [4/5] ada perubahan yang belum di-commit — mencatatnya"
    git add -A
    git commit -q -m "chore: perbarui berkas sebelum didorong ke GitHub"
  else
    hijau "  [4/5] repositori git siap, tidak ada perubahan tertunda"
  fi
fi

# ------------------------------------------------------- 5. Buat + dorong
if gh repo view "$USERNAME/$REPO_NAME" >/dev/null 2>&1; then
  kuning "  [5/5] repositori sudah ada — mendorong commit terbaru"

  git remote get-url origin >/dev/null 2>&1 || \
    git remote add origin "https://github.com/$USERNAME/$REPO_NAME.git"

  git push -u origin main || gagal "push ditolak. Cek apakah kamu punya hak tulis ke repo itu."
else
  kuning "  [5/5] membuat repositori PRIVAT baru…"

  gh repo create "$REPO_NAME" \
    --private \
    --source . \
    --remote origin \
    --description "$DESCRIPTION" \
    --push || gagal "pembuatan repositori gagal."
fi

# Label supaya repositorinya mudah ditemukan di daftar repo-mu nanti.
gh repo edit "$USERNAME/$REPO_NAME" \
  --add-topic tauri \
  --add-topic react \
  --add-topic typescript \
  --add-topic sqlite \
  --add-topic drizzle-orm \
  --add-topic mindmap \
  --add-topic local-first >/dev/null 2>&1 || true

URL="https://github.com/$USERNAME/$REPO_NAME"

echo
hijau "  Selesai."
echo
echo "  Alamat repositori:"
cyan "      $URL"
echo
echo "  Pastikan tertulis 'Private' di sebelah nama repositori saat halaman itu"
echo "  terbuka. Kalau tertulis 'Public', ubah sekarang di:"
cyan "      $URL/settings"
echo "      -> Danger Zone -> Change repository visibility -> Make private"
echo
