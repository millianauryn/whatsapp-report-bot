#!/usr/bin/env bash
# setup-wsl.sh — Siapkan bot di WSL2 Ubuntu: Node 20, deps, systemd units, backup timer.
# Jalankan DI DALAM WSL2 Ubuntu dari root repo:
#   ./wsl/setup-wsl.sh [--project-dir ~/whatsapp-report-bot] [--no-enable]
#
# Prasyarat Windows: wsl --install -d Ubuntu, lalu clone repo ke ~/whatsapp-report-bot.
set -euo pipefail

PROJECT_DIR="$HOME/whatsapp-report-bot"
ENABLE_NOW=1

while [[ $# -gt 0 ]]; do
  case "$1" in
    --project-dir) PROJECT_DIR="$2"; shift 2 ;;
    --no-enable) ENABLE_NOW=0; shift ;;
    *) echo "Argumen tidak dikenal: $1"; exit 1 ;;
  esac
done

echo "== Project: $PROJECT_DIR =="
[[ -f "$PROJECT_DIR/index.js" ]] || { echo "index.js tidak ditemukan di $PROJECT_DIR"; exit 1; }

# --- Node 20 via NodeSource (skip bila node >= 18 sudah ada) ---
if command -v node >/dev/null && [[ "$(node -v | cut -d. -f1 | tr -d 'v')" -ge 18 ]]; then
  echo "[i] node $(node -v) sudah ada, lewati install"
else
  echo "== Install Node.js 20 LTS =="
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
node -v

# --- Deps + test ---
cd "$PROJECT_DIR"
npm ci || npm install
npm test

# --- systemd user units (jalan tanpa sudo, path dinamis) ---
UNIT_DIR="$HOME/.config/systemd/user"
mkdir -p "$UNIT_DIR"
ESCAPED_DIR=$(systemd-escape --path "$PROJECT_DIR")

render() { sed "s|__PROJECT_DIR__|$PROJECT_DIR|g; s|__ESCAPED_DIR__|$ESCAPED_DIR|g" "$1"; }

render "$PROJECT_DIR/wsl/whatsapp-report-bot.service.tmpl" > "$UNIT_DIR/whatsapp-report-bot.service"
render "$PROJECT_DIR/wsl/whatsapp-report-backup.service.tmpl" > "$UNIT_DIR/whatsapp-report-backup.service"
cp "$PROJECT_DIR/wsl/whatsapp-report-backup.timer" "$UNIT_DIR/whatsapp-report-backup.timer"

chmod +x "$PROJECT_DIR/backup.sh"

systemctl --user daemon-reload

if [[ "$ENABLE_NOW" -eq 1 ]]; then
  systemctl --user enable --now whatsapp-report-bot.service
  systemctl --user enable --now whatsapp-report-backup.timer
  sleep 3
  systemctl --user status whatsapp-report-bot.service --no-pager || true
  systemctl --user list-timers --no-pager | grep -i backup || true
  curl -sf http://localhost:3000/health && echo || echo "[i] health belum merespon (mungkin masih QR/pairing)"
else
  echo "[i] Units terpasang, tidak di-enable (--no-enable). Aktifkan manual:"
  echo "    systemctl --user enable --now whatsapp-report-bot.service whatsapp-report-backup.timer"
fi

echo ''
echo 'Kontrol: systemctl --user status|restart|stop whatsapp-report-bot'
echo 'Log   : journalctl --user -u whatsapp-report-bot -f'
echo 'Linger (agar jalan tanpa login): sudo loginctl enable-linger $USER'
