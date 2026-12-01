# Cara Ganti Tenggat & Setting Group

> Kembali ke [README utama](../README.md)

> **Jangan pernah edit `data.json` manual saat bot sedang menjalankan** (menyebabkan race condition, dan flag stuck). Gunakan API endpoint di bawah ini.

## 1. Via HTTP API (cara resmi)

```bash
# Ganti 1 grup (tidak mengganggu grup lain)
curl -s -X POST http://localhost:3001/update-deadline \
  -H "Content-Type: application/json" \
  -d '{"gid":"GID_GRUP","deadline":"HH:MM"}'

# Ganti SEMUA grup allowlist sekaligus
curl -s -X POST http://localhost:3001/update-deadline \
  -H "Content-Type: application/json" \
  -d '{"deadline":"HH:MM"}'
```

*   `db.set` langsung ke memory + reload dalam 1 detik
*   Clear flag `...:reminder:HH:MM` otomatis
*   `groups_served` tetap konsisten, tidak error
*   Bot **tidak perlu restart**

## 2. Verifikasi setelah perubahan

```bash
# Cek health endpoint
curl -s http://localhost:3001/health | grep -E "groups_served|status|bot_jid"

# Cek data.json otomatis terupdate
cat data.json | grep -A2 deadline

# Cek log reminder dalam 30 detik (Windows: gunakan Get-Content logs\service.log)
Get-Content logs\service.log -Tail 50 | Select-String "Checking|inWindow|DM sent|Summary terkirim|flag exists"
```

Lihat juga [api.md](api.md) untuk daftar endpoint lengkap termasuk `/set-group-summary-time`.

## 3. Struktur Konfigurasi Files

Konfigurasi bot terbagi menjadi dua file:

**A. `config.json` — Global Settings (pengaruh semua grup):** lihat [konfigurasi.md](konfigurasi.md).

**B. `data.json.settings.groups` — Per-Group Settings**

Setiap grup terdaftar memiliki konfigurasi mandiri:

```json
{
  "120363429743078023@g.us": {
    "cadence": "daily",
    "deadline": "10:43"
  },
  "120363411450968353@g.us": {
    "cadence": "daily",
    "deadline": "10:43"
  }
}
```

**Lokasi di file:** `data.json` → `settings.groups[gid]`

**Field penjelasan:**

| Field | Deskripsi | Contoh | Catatan |
|---|---|---|---|
| `cadence` | Frekuensi: `daily`, `weekly`, `monthly`, `semimonthly` | `daily` | Wajib ada |
| `deadline` | Jam/tanggal tenggat: `"HH:MM"`, `"Jumat HH:MM"`, atau `"5 HH:MM"` (tanggal+jam untuk monthly) | `10:43` | Wajib ada |
| `summary_time` | Jam summary otomatis per grup (opsional, override global) | `17:00` | Opsional |

**Struktur lengkap di dalam `data.json`:**

```json
{
  "collections": {
    "meta": {
      "groups": ["120363429743078023@g.us", "120363411450968353@g.us"],
      "joined_links": { "...": "..." }
    },
    "settings": {
      "groups": {
        "120363429743078023@g.us": {
          "cadence": "daily",
          "deadline": "10:43",
          "summary_time": "17:00"
        },
        "120363411450968353@g.us": {
          "cadence": "daily",
          "deadline": "10:43",
          "summary_time": "17:00"
        }
      },
      "reminderDmText": "Halo{nama}, pengingat {periode} tenggat {tenggat} WITA - segera !lapor ya"
    },
    "names": { "...": "..." },
    "flags": {
      "2026-08-22": {
        "120363429743078023@g.us:reminder:10:43": true,
        "120363411450968353@g.us:reminder:10:43": true
      }
    },
    "reports": { "...": "..." }
  }
}
```

Detail flag: lihat [flag-datajson.md](flag-datajson.md).

## 4. Cara Ganti Tenggat (3 Metode)

### Metode A: Via HTTP API (REKOMENDASI, AMAN, TIDAK PERNAH `Permission denied`)

```bash
# Ganti 1 grup (tidak mengganggu grup lain)
curl -s -X POST http://localhost:3001/update-deadline \
  -H "Content-Type: application/json" \
  -d '{"gid":"120363411450968353@g.us","deadline":"10:43"}'

# Ganti SEMUA grup allowlist sekaligus
curl -s -X POST http://localhost:3001/update-deadline \
  -H "Content-Type: application/json" \
  -d '{"deadline":"10:43"}'
```

*   `data.json.settings.groups[gid]` langsung ter-update
*   `flags` hari ini clear otomatis
*   Bot tidak perlu restart

### Metode B: Edit `data.json` Manual (HANYA jika bot sudah dihentikan)

```json
"120363411450968353@g.us": {
  "cadence": "daily",
  "deadline": "10:43"
}
```

*   **Hanya lakukan** setelah `nssm stop WhatsAppReportBot` (Windows) atau `pm2 stop all` atau `systemctl stop whatsapp-report-bot`
*   **Risk jika dilanggar:** race condition (flag stuck lama), data korup
*   **Langkah aman:** `stop` → `edit data.json` → `start`

### Metode C: Ubah `config.json` global (memengaruhi deadline default baru)

```json
"deadline": "10:43"
```

*   Hanya mengatur deadline **default** untuk grup masa depan (via `src/migrate.js`)
*   Grup yang sudah terdaftar tetap pakai setting di `data.json.settings.groups[gid]`
*   Gunakan jika ingin mengubah nilai default bagi grup masa depan
*   Perlu restart bot: `nssm restart WhatsAppReportBot`

## 5. Ganti Summary Time per Grup

```bash
# Ganti summary satu grup; clear flag summary hari itu
curl -s -X POST http://localhost:3001/set-group-summary-time \
  -H "Content-Type: application/json" \
  -d '{"gid":"120363411450968353@g.us","summary_time":"15:35"}'

# Reset summary grup ke default 17:00
curl -s -X POST http://localhost:3001/set-group-summary-time \
  -H "Content-Type: application/json" \
  -d '{"gid":"120363411450968353@g.us","summary_time":"17:00"}'
```

*   `summary_time` format `HH:MM` waktu WITA; validasi regex server-side
*   Grup harus sudah terdaftar (`unknown group` jika belum)
*   Grup tanpa `summary_time` memakai default global `config.json` (`*_summary_time`, default `17:00`)
*   Bot **tidak perlu restart**

## 6. Catatan Teknis dari Debugging Terakhir

| Masalah | Penyebab | Solusi |
|---|---|---|
| Bot tidak menerima DM | `normalizeId()` menghapus `:@lid` → LID dianggap sama dengan bot LID → di-filter out | **Sudah diedit di `src/bot.js:50-68`** → perbandingan langsung `p.id === botLid` |
| Monitor log kosong | 2 instance bot bertengkar over lock (NSSM + manual terminal) | Hentikan instance manual, biarkan NSSM/PM2/systemd satu-satunya |
| `Permission denied` | Edit `data.json` manual saat bot jalan | Gunakan Metode A (API `POST /update-deadline`) atau hentikan bot dulu |
| `DM tidak sampai` (Error 463) | Nomor bot belum disimpan kontak / belum ada chat session | Simpan nomor bot di kontak peserta, atau kirim `!lapor` pertama kali dari bot |