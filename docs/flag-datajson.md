# Flag di `data.json`

> Kembali ke [README utama](../README.md)

Flag adalah penanda internal agar reminder, alert, dan summary tidak terkirim dua kali dalam periode yang sama. Hanya pola key berikut yang dibaca bot:

| Pola key | Contoh | Fungsi |
|---|---|---|
| `<gid>:reminder:<tenggat>` | `120363411450968353@g.us:reminder:12:00` | Menandai reminder sudah terkirim |
| `<gid>:alert` | `120363411450968353@g.us:alert` | Menandai alert dan recap sudah terkirim |
| `<gid>:summary:<tanggal>` | `120363411450968353@g.us:summary:2026-11-02` | Menandai summary harian sudah terkirim |
| `<gid>:final` | `120363411450968353@g.us:final` | Menandai summary terakhir sudah terkirim |

## Key luar (`periodId`) per cadence

Key pertama di dalam objek `flags` adalah `periodId` yang formatnya bergantung cadence grup:

| Cadence | Format periodId | Contoh |
|---|---|---|
| Harian (daily) | tanggal hari itu `YYYY-MM-DD` | `2026-11-02` |
| Mingguan (weekly) | tanggal Senin minggu tsb | `2026-11-02` |
| 2x sebulan (semimonthly) | `YYYY-MM-01` / `YYYY-MM-15` | `2026-11-01` |
| 1x sebulan (monthly) | `YYYY-MM` | `2026-11` |

Key sembarang atau salah format akan **diabaikan** dan dapat menyebabkan pengiriman ulang (dobel kirim).

## Aturan Aman

Jangan mengedit flag manual saat bot berjalan. Gunakan API agar flag grup terkait dibersihkan dengan benar:

- `POST /update-deadline` → menghapus flag `reminder` + `summary` grup tersebut untuk hari ini
- `POST /set-group-summary-time` → menghapus flag `summary` grup tersebut untuk hari itu

Job `periodReset` membersihkan data periode lama otomatis (dijalankan tiap tick scheduler).

Contoh struktur `flags`:

```json
"flags": {
  "2026-11-01": {
    "120363411450968353@g.us:reminder:12:00": true,
    "120363146493532165@g.us:reminder:11:30": true
  },
  "2026-11-02": {
    "120363409120673951@g.us:reminder:11:30": true,
    "120363409120673951@g.us:summary:2026-11-02": true
  }
}
```

## Deadline Window (Khusus Reminder at Deadline)

Untuk cadence yang pakai reminder di jam tenggat (`at_deadline`: semimonthly + daily/weekly/monthly dengan config `*_reminder_at_deadline=true`), scheduler menggunakan **window 5 menit** (`src/jobs/reminder.js:31-33`):

```js
const inWindow = reminderMode === 'at_deadline'
  ? (t >= state.instant && t < state.instant + 5 * 60_000)
  : (t >= state.instant - config.reminder_minutes_before * 60_000 && t < state.instant)
```

Ini mengakomodasi delay startup PM2/NSSM/reconnect agar reminder tidak terlewat. Flag tetap 1x per periode karena dikunci setelah kirim.