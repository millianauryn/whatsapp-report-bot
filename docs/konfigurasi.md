# Konfigurasi (`config.json`) & Jadwal Per Grup

> Kembali ke [README utama](../README.md)

## Konfigurasi (`config.json`)

| Kunci | Default | Keterangan |
|---|---|---|
| `deadline` | `"11:30"` | Jadwal default grup: `"11:30"` = harian; `"Jumat 11:30"` = mingguan; `"5 11:30"` = bulanan tgl 5 |
| `timezone` | `"Asia/Makassar"` | Zona waktu pemantauan (WITA). Ganti sesuai kebutuhan |
| `reminder_minutes_before` | `60` | Berapa menit sebelum tenggat recap grup dikirim (untuk daily/weekly/monthly jika config `*_reminder_at_deadline=false`) |
| `check_interval_seconds` | `30` | Interval pengecekan scheduler (real-time detection) |
| `exclude_admins` | `false` | `true` = admin grup tidak wajib lapor dan tidak muncul di daftar |
| `allowed_group_links` | `[]` | Daftar link undangan grup yang diizinkan. Bot join & melayani HANYA grup dari link ini |
| `data_file` | `"data.json"` | Lokasi file data |
| `auth_dir` | `"auth_info"` | Folder sesi WhatsApp |
| `health_port` | `3001` | Port HTTP health check endpoint |
| `health_host` | `"127.0.0.1"` | Host binding health check (localhost only untuk keamanan) |
| `health_token` | `""` | Token opsional untuk health check (Bearer token) |
| `queue_file` | `"queue.jsonl"` | File antrian pesan persisten |
| `queue_flush_interval_ms` | `500` | Interval flush antrian (ms) |
| `queue_max_size` | `10000` | Ukuran maksimal antrian |
| `daily_reminder_at_deadline` | `true` | `true` = reminder di jam tenggat (bukan 60 menit sebelum) |
| `daily_summary_time` | `"17:00"` | Waktu summary harian otomatis |
| `weekly_reminder_at_deadline` | `true` | `true` = reminder di jam tenggat |
| `weekly_summary_time` | `"17:00"` | Waktu summary mingguan |
| `monthly_reminder_at_deadline` | `true` | `true` = reminder di jam tenggat |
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

## Jadwal Per Grup

Setiap grup terdaftar otomatis mendapat **jadwal 2xsebulan** (preset dijalankan saat bot terhubung; grup baru yang bergabung belakangan ikut dipreset). **Tidak ada perintah chat** untuk mengubahnya; reset dan pergantian periode sepenuhnya otomatis. Untuk **1x sebulan** (grup spesifik, bot aktif 1 hari/bulan): atur manual di `data.json` → `settings.groups[gid] = { "cadence": "monthly", "deadline": "5 11:30" }` — preset tidak menimpa pengaturan manual.

| Cadence | Reminder | Summary | Alert |
|---|---|---|---|
| **2x sebulan (semimonthly)** | Pas jam tenggat (mis. 11:30) | 17:00 harian selama cycle | 1 menit setelah tenggat |
| **1x sebulan (monthly)** | Pas jam tenggat | Waktu terkonfigurasi (default 17:00) | 1 menit setelah tenggat |
| **Mingguan (weekly)** | Pas jam tenggat | Waktu terkonfigurasi (default 17:00) | 1 menit setelah tenggat |
| **Harian (daily)** | Pas jam tenggat | Waktu terkonfigurasi (default 17:00) | 1 menit setelah tenggat |

> **Catatan:** Untuk cadence `daily`/`weekly`/`monthly`, reminder dikirim **pas jam tenggat** (bukan 60 menit sebelumnya) jika config `*_reminder_at_deadline: true` (default). Summary dikirim di waktu terkonfigurasi (`*_summary_time`, default 17:00). Alert selalu 1 menit setelah tenggat.

### Grup Saat Ini (dari data.json)

| GID | Cadence | Deadline | Summary Time |
|---|---|---|---|
| `120363411450968353@g.us` | semimonthly | 12:00 | 17:00 |
| `120363146493532165@g.us` | semimonthly | 11:30 | 17:00 |
| `120363409120673951@g.us` | daily | 11:30 | 17:00 |

---

## Format Deadline

| Format | Contoh | Arti |
|---|---|---|
| `HH:MM` | `11:30` | Harian jam 11:30 |
| `Hari HH:MM` | `Jumat 11:30` | Mingguan setiap Jumat jam 11:30 |
| `DD HH:MM` | `5 11:30` | Bulanan setiap tanggal 5 jam 11:30 |

---

## Environment Variables (Override config.json)

| Env | config.json key | Contoh |
|---|---|---|
| `BOT_HEALTH_PORT` | `health_port` | `3001` |
| `BOT_HEALTH_HOST` | `health_host` | `0.0.0.0` |
| `BOT_HEALTH_TOKEN` | `health_token` | `secret123` |

NSSM service sudah set `BOT_HEALTH_PORT=3001` via `AppEnvironmentExtra`.