# Bot Laporan WhatsApp

Bot WhatsApp untuk mengumpulkan laporan dari peserta grup dengan **jadwal 2xsebulan** (ditetapkan otomatis per grup). Bot melacak siapa yang sudah lapor / belum lapor, mengirim pengingat DM, dan memberi tahu real-time saat tenggat lewat. Semua waktu mengikuti **zona waktu WITA** (Asia/Makassar).

Dibangun dengan [Baileys](https://github.com/WhiskeysSockets/Baileys) (protocol WhatsApp Web). Gratis, tanpa biaya bulanan.

---

## Daftar Isi

- [Fitur](#fitur)
- [Persyaratan](#persyaratan)
- [Instalasi & Menjalankan](#instalasi-menjalankan)
- [Konfigurasi](#konfigurasi-configjson)
- [Windows Server (NSSM + Task Scheduler)](#windows-server-nssm--task-scheduler)
- [Grup Center & Lapor Manual](#grup-center--lapor-manual)
- [Jadwal Per Grup](#jadwal-per-grup)
- [Cara Ganti Tenggat](#cara-ganti-tenggat-resmi-dan-setup-group)
- [Perintah](#perintah-di-grup-awalan-)
- [Alur Otomatis](#alur-otomatis-per-jadwal-grup)
- [Health Check & Message Queue](#health-check--message-queue)
- [Edit data.json (Workflow Aman)](#edit-datajson-workflow-aman)
- [Migrasi ke Perangkat Lain](#migrasi-ke-perangkat-lain)
- [Troubleshooting & Crash Prevention](#troubleshooting)

---

## Fitur {#fitur}

- **Jadwal per grup** — 2xsebulan otomatis (cycle 1–4 & 15–18), atau daily/weekly/monthly per grup
- `!lapor <nama>` — Mengirim laporan di grup masing-masing (tanpa status admin bot)
- `!manual-lapor <gid> <lid> <nama> [tanggal]` — Input laporan manual dari **Grup Center** ke grup manapun tanpa perlu join grup target
- `!check` — Melihat list laporan (dari Grup Center menampilkan **semua grup**, dari grup biasa menampilkan grup itu sendiri)
- **Log Real-Time** — Notifikasi otomatis dikirim ke Grup Center setiap ada laporan baru di grup manapun
- **Pengingat otomatis** — Pas jam tenggat + alert 1 menit kemudian (untuk 2xsebulan)
- **Auto-reconnect & crash prevention** — Exception handler + reconnection loop
- **Health endpoint** — `http://localhost:3001/health` untuk monitoring
- **Windows autostart** — NSSM service (crash restart) + Task Scheduler (boot autostart)

---

## Persyaratan {#persyaratan}

- Node.js **18+** (disarankan 20+)
- Satu nomor WhatsApp khusus sebagai bot
- Nomor bot **disimpan di kontak peserta** agar DM bot terkirim

---

## Instalasi & Menjalankan {#instalasi-menjalankan}

```bash
cd whatsapp-report-bot
npm install

# Pertama kali: scan QR
node index.js

# Atau pakai kode pairing
node index.js --pair 6281234567890
```

Setelah login, sesi tersimpan **terenkripsi** (AES-256-GCM) dalam `auth_info/session.enc`. Kunci sesi ada di `auth_info/auth.key` — **jangan dibackup**: backup sesi aman hanya jika kunci tidak ikut tersalin.

> **Hanya boleh satu instance bot berjalan sekaligus.** Jika dijalankan dua proses dengan session yang sama, WhatsApp akan menutup koneksi salah satunya (error `replaced`). Gunakan NSSM/PM2 atau hentikan instance lain sebelum memulai yang baru.

---

## Windows Server (NSSM + Task Scheduler) {#windows-server-nssm--task-scheduler}

### Arsitektur

```
NORMAL   : Windows Server = UTAMA (NSSM service jalan 24/7 + Task Scheduler boot)
           Linux          = STANDBY DINGIN (systemd disabled)

FAILOVER : Stop Windows NSSM → salin data.json + auth_info ke Linux
           → start systemd di Linux
FAILBACK : kebalikannya
```

### 1. Prasyarat

| Kebutuhan | Catatan |
|---|---|
| Node.js **20 LTS** | https://nodejs.org — install MSI default |
| NSSM | https://nssm.cc/download — salin `nssm.exe` ke folder `windows\bin\` atau tambahkan ke PATH |
| Akses RDP + Administrator | Untuk pasang service dan firewall |
| Folder proyek lengkap | Lihat tabel "File bawa" di bawah |

### 2. File yang Dibawa vs Ditinggal

**Bawa (WAJIB):**

| File/Folder | Alasan |
|---|---|
| `index.js`, `src/`, `test/` | Kode bot |
| `package.json`, `package-lock.json` | `npm ci` reproducible |
| `config.json` | Konfigurasi (link grup allowlist, dll.) |
| `data.json` | Grup terdaftar, setting per-grup, nama, laporan |
| `auth_info/` | **Sesi WhatsApp terenkripsi** — bawa agar **tidak perlu scan QR ulang** |
| `docs/`, `windows/` | Dokumentasi + skrip |

**Tinggalkan:** `node_modules/` (install ulang), `backups/`, `queue.jsonl`

### 3. Langkah Migrasi ke Windows

#### A. Matikan bot Linux (WAJIB lebih dulu)

```bash
sudo systemctl stop whatsapp-report-bot
sudo systemctl disable whatsapp-report-bot
sudo systemctl disable --now whatsapp-report-backup.timer
```

> Aturan emas: **hanya SATU instance aktif di seluruh dunia.**

#### B. Salin folder proyek ke Windows Server

```bash
tar --exclude='node_modules' --exclude='backups' --exclude='queue.jsonl' \
    -czf bot-migrasi.tar.gz whatsapp-report-bot
# transfer bot-migrasi.tar.gz (WinSCP / scp) dan ekstrak di C:\bot\
```

Hasil akhir disarankan: `C:\bot\whatsapp-report-bot\`

#### C. Install dependensi & test

```powershell
npm install        # atau: npm ci
npm test           # harus hijau
```

#### D. Uji konsol dulu (sebelum dijadikan service)

```powershell
node index.js
```

Harus langsung muncul `Login sebagai: 628...@s.whatsapp.net` **tanpa minta QR**. Tekan Ctrl+C setelah yakin.

Jika diminta QR ulang: `auth_info/` tidak ikut tersalin — ulangi langkah B.

#### E. Pasang sebagai service (NSSM)

PowerShell **as Administrator**, dari folder `windows\`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install-service.ps1 `
    -ProjectDir C:\bot\whatsapp-report-bot -Port 3001 -OpenFirewall
```

Script akan:
- Registrasi service `WhatsAppReportBot` → auto-start saat boot
- Auto-restart saat crash (jeda 10 detik)
- Log ke `logs\service.log` (rotasi 10 MB)
- Buka firewall TCP 3001
- Set env `BOT_HEALTH_PORT=3001`

#### F. Verifikasi

```powershell
nssm status WhatsAppReportBot
Invoke-RestMethod http://localhost:3001/health
Get-Content logs\service.log -Tail 20
```

### 4. Boot Autostart (Task Scheduler) — Tambahan

NSSM sudah `SERVICE_AUTO_START`. Task Scheduler ditambah sebagai **lapisan ke-2** untuk memastikan service nyala setelah reboot (mis. Windows Update mematikan service):

```powershell
# Jalankan sekali sebagai Administrator
schtasks /create /tn "WhatsAppReportBot Boot" `
  /tr "nssm start WhatsAppReportBot" `
  /sc onstart /ru SYSTEM /rl HIGHEST /f
```

### 5. Backup Terjadwal (Windows)

Task Scheduler harian jam 08:00 (sesuaikan TZ server):

```powershell
schtasks /create /tn "WhatsAppReportBot Backup" `
  /tr "powershell -NoProfile -ExecutionPolicy Bypass -File C:\bot\whatsapp-report-bot\windows\backup.ps1 -KeepDays 30" `
  /sc daily /st 08:00 /ru SYSTEM /rl HIGHEST /f
```

Uji manual: `.\backup.ps1` → hasil di `backups\report-bot-*.zip`.

---

## Konfigurasi (`config.json`) {#konfigurasi-configjson}

| Kunci | Default | Keterangan |
|---|---|---|
| `deadline` | `"11:30"` | Tenggat default grup |
| `timezone` | `"Asia/Makassar"` | Zona waktu (WITA) |
| `reminder_minutes_before` | `60` | Menit sebelum tenggat (untuk daily/weekly/monthly jika tidak `at_deadline`) |
| `check_interval_seconds` | `30` | Interval pengecekan scheduler |
| `exclude_admins` | `false` | Admin tetap dihitung dalam list lapor |
| `allowed_group_links` | `[...]` | Link undangan grup yang diizinkan. Bot join & melayani HANYA grup dari link ini |
| `data_file` | `"data.json"` | Lokasi file data |
| `auth_dir` | `"auth_info"` | Folder sesi WhatsApp |
| `health_port` | `3001` | Port HTTP health check endpoint |
| `health_host` | `"127.0.0.1"` | Host binding health check (localhost only) |
| `health_token` | `""` | Token opsional untuk health check (Bearer token) |
| `queue_file` | `"queue.jsonl"` | File antrian pesan persisten |
| `queue_flush_interval_ms` | `500` | Interval flush antrian (ms) |
| `queue_max_size` | `10000` | Ukuran maksimal antrian |
| `daily_reminder_at_deadline` | `true` | Reminder di jam tenggat (bukan 60 menit sebelum) |
| `daily_summary_time` | `"17:00"` | Waktu summary harian otomatis |
| `weekly_reminder_at_deadline` | `true` | Reminder di jam tenggat |
| `weekly_summary_time` | `"17:00"` | Waktu summary mingguan |
| `monthly_reminder_at_deadline` | `true` | Reminder di jam tenggat |
| `monthly_summary_time` | `"17:00"` | Waktu summary bulanan |
| `manual_lapor_group` | `"120363409120673951@g.us"` | ID Grup Center (Command Center) |

Contoh isi lengkap (config.json saat ini):

```json
{
  "deadline": "11:30",
  "timezone": "Asia/Makassar",
  "reminder_minutes_before": 60,
  "check_interval_seconds": 30,
  "exclude_admins": false,
  "allowed_group_links": [
    "https://chat.whatsapp.com/DICjOKwFdOj6jOInzDAnYp",
    "https://chat.whatsapp.com/HiKCQDaNWXeFRERgZFQDEa",
    "https://chat.whatsapp.com/KKSAKtAIW4C7dC3ozzW54y"
  ],
  "data_file": "data.json",
  "auth_dir": "auth_info",
  "health_port": 3001,
  "health_host": "127.0.0.1",
  "health_token": "",
  "queue_file": "queue.jsonl",
  "queue_flush_interval_ms": 500,
  "queue_max_size": 10000,
  "daily_reminder_at_deadline": true,
  "daily_summary_time": "17:00",
  "weekly_reminder_at_deadline": true,
  "weekly_summary_time": "17:00",
  "monthly_reminder_at_deadline": true,
  "monthly_summary_time": "17:00",
  "manual_lapor_group": "120363409120673951@g.us"
}
```

---

## Grup Center & Lapor Manual {#grup-center--lapor-manual}

Grup Center (`120363409120673951@g.us`) berfungsi sebagai **Command Center** bot:

1. **Input Laporan Manual (`!manual-lapor`)**:
   - Bisa digunakan oleh siapa saja di grup center
   - Tidak perlu bergabung ke grup target
   - Format: `!manual-lapor <gid_target> <lid_user> <nama> [tanggal]`
   - Contoh: `!manual-lapor 120363146493532165@g.us 204247287226396@lid PBJ Budi 2026-09-15`
   - Otomatis masuk ke report grup target, dihitung di `!check` dan summary deadline

2. **Monitoring Multi-Grup (`!check`)**:
   - Mengetik `!check` di grup center menampilkan status laporan **semua grup terdaftar sekaligus**
   - Mengetik `!check` di grup biasa hanya menampilkan status grup tersebut

3. **Log Laporan Real-Time**:
   - Setiap ada anggota yang mengetik `!lapor` di grup asalnya, notifikasi ringkas otomatis dikirim ke grup center

---

## Jadwal Per Grup {#jadwal-per-grup}

Setiap grup terdaftar otomatis mendapat **jadwal 2xsebulan** (preset dijalankan saat bot terhubung; grup baru yang bergabung belakangan ikut dipreset). **Tidak ada perintah chat** untuk mengubahnya; reset dan pergantian periode sepenuhnya otomatis.

Untuk **1x sebulan** (grup spesifik): atur manual di `data.json` → `settings.groups[gid] = { "cadence": "monthly", "deadline": "5 11:30" }` — preset tidak menimpa pengaturan manual.

| Cadence | Reminder | Summary | Alert |
|---|---|---|---|
| **2x sebulan (semimonthly)** | Pas jam tenggat (mis. 11:30) | 17:00 harian selama cycle | 1 menit setelah tenggat |
| **1x sebulan (monthly)** | Pas jam tenggat | Waktu terkonfigurasi (default 17:00) | 1 menit setelah tenggat |
| **Mingguan (weekly)** | Pas jam tenggat | Waktu terkonfigurasi (default 17:00) | 1 menit setelah tenggat |
| **Harian (daily)** | Pas jam tenggat | Waktu terkonfigurasi (default 17:00) | 1 menit setelah tenggat |

> **Catatan:** Untuk cadence `daily`/`weekly`/`monthly`, reminder dikirim **pas jam tenggat** (bukan 60 menit sebelumnya) jika config `*_reminder_at_deadline: true` (default). Summary dikirim di waktu terkonfigurasi (`*_summary_time`, default 17:00). Alert selalu 1 menit setelah tenggat.

### Grup Saat Ini (data.json)

| GID | Nama (deskripsi) | Cadence | Deadline |
|---|---|---|---|
| `120363411450968353@g.us` | Semimonthly 12:00 | semimonthly | 12:00 |
| `120363146493532165@g.us` | Semimonthly 11:30 | semimonthly | 11:30 |
| `120363409120673951@g.us` | Daily 11:30 (Grup Center) | daily | 11:30 |

---

## Cara Ganti Tenggat (Resmi & Aman) {#cara-ganti-tenggat-resmi-dan-setup-group}

> **Jangan pernah edit `data.json` manual saat bot sedang menjalankan** (race condition, flag stuck). Gunakan API endpoint di bawah ini.

### 1. Via HTTP API (REKOMENDASI, aman, tidak perlu restart)

```bash
# Ganti 1 grup (tidak mengganggu grup lain)
curl -s -X POST http://localhost:3001/update-deadline \
  -H "Content-Type: application/json" \
  -d '{"gid":"120363411450968353@g.us","deadline":"10:00"}'

# Ganti SEMUA grup allowlist sekaligus
curl -s -X POST http://localhost:3001/update-deadline \
  -H "Content-Type: application/json" \
  -d '{"deadline":"10:00"}'
```

*   `data.json.settings.groups[gid]` langsung ter-update
*   `flags` hari ini clear otomatis
*   Bot **tidak perlu restart**

### 2. Verifikasi setelah perubahan

```bash
# Cek health endpoint
curl -s http://localhost:3001/health | grep -E "groups_served|status|bot_jid"

# Cek data.json otomatis terupdate
cat data.json | grep -A2 deadline

# Cek log reminder dalam 30 detik (Windows: gunakan Get-Content logs\service.log)
Get-Content logs\service.log -Tail 50 | Select-String "Checking|inWindow|DM sent|Summary terkirim|flag exists"
```

Lihat juga [api.md](docs/api.md) untuk daftar endpoint lengkap termasuk `/set-group-summary-time`.

---

## Perintah (di grup, awalan `!`) {#perintah-di-grup-awalan-}

| Perintah | Lokasi / Izin | Fungsi |
|---|---|---|
| `!lapor <nama>` | Grup asal (semua anggota) | Mengirim laporan |
| `!manual-lapor <gid> <lid> <nama> [tgl]` | **Grup Center saja** | Input laporan manual ke grup target |
| `!check` | Grup Center | Cek status laporan **semua grup** |
| `!check` | Grup biasa | Cek status laporan grup saat ini |
| `!bantuan` | Semua grup | Bantuan format perintah |

> **DM (private chat) diblokir total.** Bot tidak menerima pesan/perintah apapun dari private chat.

---

## Alur Otomatis per Jadwal Grup {#alur-otomatis-per-jadwal-grup}

### Daily / Weekly / Monthly

```
tenggat        tenggat + 1mnt      17:00
deadline ─────► alert DM + recap ────► summary otomatis
(reminder DM)    (DM + recap grup)    (auto !check ke grup)
```

### 2x Sebulan (Semimonthly)

```
tgl 1/15 00:00        tgl 3/17 11:30           tgl 4/18 17:00        tgl 4/18 23:58   tgl 5/19 00:00
periode dibuka  ─────►  reminder DM (pas jam)  ►  summary harian  ───►  summary        ►  reset + lapor
lapor diterima   │    lalu alert DM + recap         (17:00, tiap        terakhir          ditolak
                    │    1 mnt kemudian)              hari cycle)       (23:58)           (gap)
```

- Summary **17:00** dikirim tiap hari selama cycle (4x per cycle)
- Lapor setelah tenggat sampai akhir periode tetap diterima (tanpa penanda terlambat)
- Di tanggal sela (5–14 dan 19–31) `!lapor` ditolak dengan info jadwal berikutnya
- Grup baru yang bergabung setelahnya otomatis dipreset sama (2xsebulan 11:30)

### Cara Bot Masuk Grup (hanya link yang diizinkan)

Bot **hanya bekerja di grup yang link undangannya terdaftar** di `config.json` → `allowed_group_links`:

1. Buat link undangan grup di WhatsApp (grup boleh terbuka/bebas bergabung, atau Anda sebagai admin menambahkan).
2. Isi `allowed_group_links` dengan link tersebut (bisa lebih dari satu), lalu restart bot (`nssm restart WhatsAppReportBot`).
3. Saat start, bot join grup dari tiap link, mendaftarkannya, dan mulai melayani.
4. Grup yang pernah di-join tersimpan di `data.json` (`meta.joined_links`) — restart tidak akan join ulang.

**Grup lain diabaikan total:** bot yang ditambahkan langsung ke grup lain (bukan via link diizinkan) tidak akan terdaftar, tidak membalas, dan tidak mengirim recap atau summary.

---

## Health Check & Message Queue {#health-check--message-queue}

### Health Check Endpoint

- **URL**: `http://localhost:3001/health` (port 3001, bind 127.0.0.1)
- **Response**: JSON dengan status bot
- **Auth**: Opsional Bearer token via `health_token` di config

Contoh response:

```json
{
  "status": "healthy",
  "wa_connected": true,
  "uptime_ms": 123456,
  "last_message_ms": 1692600000000,
  "connection_lost_ms": null,
  "groups_served": 3,
  "bot_jid": "6283164457305:5@s.whatsapp.net",
  "timestamp": "2026-11-02T02:37:15.478Z"
}
```

Status: `healthy` / `degraded` / `offline`

### Message Queue

Konfigurasi di `config.json`:
```json
{
  "queue_file": "queue.jsonl",
  "queue_flush_interval_ms": 500,
  "queue_max_size": 10000
}
```

Queue dipakai untuk fallback mention grup bila DM gagal (Error 463 / account restricted).

---

## Edit data.json (Workflow Aman) {#edit-datajson-workflow-aman}

### Kapan Butuh Edit Manual `data.json`

- Tambah/ubah nama peserta (`collections.names`)
- Reset laporan periode tertentu (`collections.reports`)
- Bersihkan flag macet (`collections.flags`)
- Ubah setting grup yang **tidak** bisa lewat API (mis. `cadence`)

### Workflow Aman (Windows + NSSM)

```powershell
# 1. Hentikan service (WAJIB)
nssm stop WhatsAppReportBot

# 2. Edit data.json (Notepad / VS Code / script)
notepad data.json

# 3. Jalankan ulang service
nssm start WhatsAppReportBot

# 4. Verifikasi
Invoke-RestMethod http://localhost:3001/health
Get-Content logs\service.log -Tail 30
```

### Workflow Aman (PM2 — jika pakai PM2)

```bash
# 1. Hentikan bot
pm2 stop all

# 2. Edit data.json
nano data.json

# 3. Jalankan ulang
pm2 start all

# 4. Verifikasi
curl -s http://localhost:3001/health
pm2 logs --lines 30
```

### Workflow Aman (Linux systemd)

```bash
# 1. Hentikan bot
sudo systemctl stop whatsapp-report-bot

# 2. Edit data.json
nano data.json

# 3. Jalankan ulang
sudo systemctl start whatsapp-report-bot

# 4. Verifikasi
curl -s http://localhost:3001/health
journalctl -u whatsapp-report-bot -n 30
```

### Peringatan

| Risiko | Penyebab | Solusi |
|---|---|---|
| `Permission denied` | File dikunci proses bot / owner root | Hentikan bot dulu (step 1) |
| Flag stuck / dobel kirim | Bot baca flag lama saat menulis | Hentikan bot dulu + hapus flag terkait manual |
| Data hilang | Proses bot write saat Anda edit | Hentikan bot dulu |
| QR diminta ulang | `auth_info/` ikut tertimpa / corrupt | Jangan sentuh `auth_info/` saat edit data.json |

---

## Migrasi ke Perangkat Lain {#migrasi-ke-perangkat-lain}

### Skenario Umum

| Skenario | Sumber | Tujuan |
|---|---|---|
| Upgrade server | Windows lama | Windows baru |
| Pindah OS | Windows | Linux (Ubuntu) |
| Failover darurat | Windows (mati) | Linux (standby) |
| Rollback | Linux (aktif) | Windows (pulih) |

### File yang Harus Dipindahkan (WAJIB)

| File/Folder | Wajib? | Catatan |
|---|---|---|
| `data.json` | ✅ Ya | Semua laporan, nama, flag, setting grup |
| `auth_info/` | ✅ Ya | **Sesi WA terenkripsi** — tanpa ini butuh scan QR ulang |
| `config.json` | ✅ Ya | Konfigurasi global (link grup, port, dll.) |
| `index.js`, `src/`, `package*.json` | ✅ Ya | Kode bot (salin folder proyek utuh) |
| `windows/` (jika ke Windows) | Ya | Skrip NSSM & backup |

**JANGAN dipindahkan:** `node_modules/` (install ulang), `backups/`, `queue.jsonl`, `logs/`

### Langkah Migrasi Universal

#### 1. Matikan bot di sumber (WAJIB)

```powershell
# Windows (NSSM)
nssm stop WhatsAppReportBot

# Windows (PM2)
pm2 stop all

# Linux (systemd)
sudo systemctl stop whatsapp-report-bot
```

#### 2. Salin folder proyek (tanpa node_modules/backups/queue.jsonl)

```bash
# Dari Linux ke Windows (contoh)
tar --exclude='node_modules' --exclude='backups' --exclude='queue.jsonl' \
    -czf bot-migrasi.tar.gz whatsapp-report-bot
scp bot-migrasi.tar.gz user@windows-server:C:\bot\
# Di Windows: ekstrak ke C:\bot\whatsapp-report-bot\
```

#### 3. Di tujuan: install dependensi & test

```powershell
# Windows
cd C:\bot\whatsapp-report-bot
npm install
npm test

# Linux
cd ~/whatsapp-report-bot
npm install
npm test
```

#### 4. Uji konsol (harus login tanpa QR)

```bash
node index.js
# Harus muncul: "Login sebagai: 6283164457305:5@s.whatsapp.net"
# Tekan Ctrl+C
```

#### 5. Pasang service/autostart di tujuan

**Windows (NSSM + Task Scheduler):**
```powershell
# Dari folder windows\ sebagai Administrator
powershell -NoProfile -ExecutionPolicy Bypass -File .\install-service.ps1 `
    -ProjectDir C:\bot\whatsapp-report-bot -Port 3001 -OpenFirewall

# Boot autostart tambahan
schtasks /create /tn "WhatsAppReportBot Boot" `
  /tr "nssm start WhatsAppReportBot" `
  /sc onstart /ru SYSTEM /rl HIGHEST /f
```

**Linux (systemd):**
```bash
# Gunakan file service yang sudah ada di repo atau buat baru
sudo cp whatsapp-report-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now whatsapp-report-bot
```

#### 6. Verifikasi health endpoint

```bash
curl -s http://localhost:3001/health | jq .
# Pastikan: status=healthy, wa_connected=true, groups_served=3
```

### Failover Darurat (Windows → Linux)

1. **Windows:** `nssm stop WhatsAppReportBot`
2. **Salin `data.json` + `auth_info\`** dari Windows ke Linux (timpa)
3. **Linux:** `sudo systemctl start whatsapp-report-bot`
4. **Verifikasi:** `curl http://localhost:3001/health`

### Failback (Linux → Windows)

1. **Linux:** `sudo systemctl stop whatsapp-report-bot`
2. **Salin `data.json` + `auth_info/`** dari Linux ke Windows (timpa)
3. **Windows:** `nssm start WhatsAppReportBot`
4. **Verifikasi:** `Invoke-RestMethod http://localhost:3001/health`

### Aturan Sumber Kebenaran

| Data | Sumber Kebenaran |
|---|---|
| Kode & `config.json` | Repo git (sync manual atau git pull) |
| `data.json`, `auth_info/` | **Mesin yang SEDANG AKTIF**; mengalir aktif → standby saat failover |

> **Catatan:** `auth_info/` dan `data.json` sengaja **TIDAK masuk git** — keduanya rahasia/runtime, dipindahkan manual hanya saat migrasi/failover.

---

## Troubleshooting & Crash Prevention {#troubleshooting}

| Masalah | Penyebab & Solusi |
|---|---|
| Bot mati / crash | NSSM auto-restart 10 detik. Cek `logs\service-error.log`. PM2: `pm2 restart all` |
| Internet putus | Bot otomatis reconnect bertahap (1.5s, 3s, ... max 30s) |
| Server reboot | NSSM `SERVICE_AUTO_START` + Task Scheduler boot trigger. Backup harian via Task Scheduler |
| Sesi logout / QR diminta ulang | Hapus folder `auth_info/`, jalankan ulang `node index.js` untuk pairing baru |
| `/health` tak bisa diakses | Firewall: pastikan `-OpenFirewall` dipakai atau rule inbound TCP 3001 ada |
| Bot tiba-tiba mati tanpa jejak | Defender/AV memblokir node/Baileys → tambah exclusion folder proyek |
| `replaced` di log | Ada instance lain dengan nomor sama (Linux nyala? konsol manual?) — matikan satu |
| Jam summary/meleset | Bot memakai `Asia/Makassar` eksplisit, tapi pastikan jam server benar (NTP): `w32tm /query /status` |
| Edit `data.json` error `Permission denied` | Bot masih jalan. Hentikan service dulu (`nssm stop` / `pm2 stop` / `systemctl stop`) |
| `chmod 600 auth.key` tidak efektif | Normal di NTFS — amankan via ACL: folder proyek hanya untuk user service + Administrator |

---

## Referensi Cepat

| File | Fungsi |
|---|---|
| `config.json` | Konfigurasi global (port, timezone, link grup, dll.) |
| `data.json` | Data runtime: nama, laporan, flag, setting per grup |
| `auth_info/` | Sesi WhatsApp terenkripsi (jangan dihapus kecuali mau login ulang) |
| `windows/install-service.ps1` | Pasang NSSM service Windows |
| `windows/backup.ps1` | Backup terjadwal (zip config+data+auth_info) |
| `docs/api.md` | Daftar lengkap HTTP API endpoint |
| `docs/konfigurasi.md` | Detail konfigurasi & jadwal per grup |
| `docs/flag-datajson.md` | Penjelasan flag internal |
| `docs/alur-jadwal.md` | Diagram alur otomatis per cadence |
| `docs/health-check.md` | Health endpoint detail |
| `docs/ganti-tenggat.md` | Cara ganti tenggat via API |
| `docs/migrasi-windows.md` | Migrasi detail Windows ↔ Linux |