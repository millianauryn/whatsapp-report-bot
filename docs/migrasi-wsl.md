# Migrasi Bot ke WSL2 Ubuntu (Full)

> Kembali ke [README utama](../README.md) · Setup: [`wsl/setup-wsl.sh`](../wsl/setup-wsl.sh) · Unit lama (server fisik): `whatsapp-report-bot.service`, `whatsapp-report-backup.{service,timer}`

Arsitektur setelah migrasi:

```
UTAMA   : WSL2 Ubuntu = jalan 24/7 (systemd --user units)
MATI    : PM2 Windows + NSSM = WAJIB stop (satu sesi WA saja)
```

## 1. Install WSL2 Ubuntu (di Windows, PowerShell Admin)

```powershell
wsl --install -d Ubuntu
wsl --update
wsl --set-default Ubuntu
```

Restart bila diminta. Pastikan systemd aktif (default di Ubuntu 22.04+):

```bash
systemctl --version
```

## 2. Matikan bot Windows dulu (WAJIB)

Dua instance = `conflict (replaced)`, sesi saling tendang.

```powershell
pm2 stop whatsapp-report-bot
Get-Process node | Where-Object { (Get-CimInstance Win32_Process -Filter "ProcessId=$($_.Id)").CommandLine -like "*index.js*" } | Stop-Process -Force
```

## 3. Salin proyek ke dalam WSL (jangan jalan dari /mnt/c)

Performa + permission (`auth.key` mode 600) rusak di `/mnt/c`. Clone ke home Linux:

```bash
mkdir -p ~/ && cd ~
git clone <repo-url> whatsapp-report-bot   # atau: cp -r /mnt/c/whatsapp-report-bot ~/whatsapp-report-bot
cd ~/whatsapp-report-bot
```

Bawa runtime (TIDAK masuk git): `data.json`, `auth_info/` — salin dari Windows agar tidak scan QR ulang:

```bash
cp /mnt/c/whatsapp-report-bot/data.json .
cp -r /mnt/c/whatsapp-report-bot/auth_info .
chmod 700 auth_info && chmod 600 auth_info/auth.key
```

## 4. Jalankan setup

```bash
./wsl/setup-wsl.sh
# opsi: ./wsl/setup-wsl.sh --project-dir ~/whatsapp-report-bot --no-enable
```

Script: install Node 20 (bila belum ada) → `npm ci` → `npm test` → render user units ke `~/.config/systemd/user/` → `enable --now` bot + backup timer.

Tanpa login persistence (agar jalan setelah reboot tanpa login):

```bash
sudo loginctl enable-linger $USER
```

## 5. Verifikasi

```bash
systemctl --user status whatsapp-report-bot
journalctl --user -u whatsapp-report-bot -f
curl http://localhost:3000/health
systemctl --user list-timers | grep backup
```

Harus `Login sebagai: 628...@s.whatsapp.net` tanpa QR bila `auth_info/` terbawa. Tes `!check` dari grup center.

## 6. Kontrol harian (pengganti systemctl sistem)

```bash
systemctl --user status whatsapp-report-bot
systemctl --user restart whatsapp-report-bot
systemctl --user stop whatsapp-report-bot
journalctl --user -u whatsapp-report-bot -f
systemctl --user start whatsapp-report-backup.service   # backup manual
```

## 7. Akses health dari Windows

WSL2 punya IP sendiri. Dari PowerShell:

```powershell
wsl hostname -I
Invoke-RestMethod http://<ip-wsl>:3000/health
```

Atau port-forward bila perlu akses LAN (lihat `netsh interface portproxy`).

## 8. Troubleshooting

| Gejala | Solusi |
|---|---|
| `conflict (replaced)` | Instance Windows masih hidup — matikan, restart unit WSL |
| QR diminta ulang | `auth_info/` tidak terbawa / permission salah — salin ulang + `chmod 700/600` |
| Unit tidak jalan setelah reboot | `sudo loginctl enable-linger $USER` belum dijalankan |
| `npm test` gagal | Samakan Node (`node -v` ≥ 18, disarankan 20) |
| Lambat / file lock | Pastikan repo di `~/`, bukan `/mnt/c` |
