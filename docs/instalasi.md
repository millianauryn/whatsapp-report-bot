# Instalasi & Menjalankan

> Kembali ke [README utama](../README.md)

## Persyaratan

- Node.js **18+** (disarankan 20+)
- Satu nomor WhatsApp khusus sebagai bot (bisa nomor biasa/WhatsApp Business)
- Nomor bot **harus disimpan di kontak peserta** agar DM dari bot bisa terkirim

## Instalasi & Menjalankan

```bash
cd whatsapp-report-bot
npm install

# Pertama kali: scan QR dengan WhatsApp di nomor bot
node index.js

# Atau pakai kode pairing (lebih mudah untuk server jauh)
node index.js --pair 6281234567890
```

#### Langkah pairing (untuk server jauh)

1. Jalankan `node index.js --pair 628...0` → muncul kode 8-digit
2. Buka WhatsApp di HP nomor bot → `Imcom > Undang > Masukkan kode`
3. Tunggu sampai log tampil `Login sebagai: 628...@s.whatsapp.net`
4. Kode pairing **kadaluarsa 2 menit** — jika gagal, jalankan ulang perintah

- Setelah login, sesi tersimpan **terenkripsi** (AES-256-GCM) dalam satu file `auth_info/session.enc` — mulai ulang tidak perlu scan ulang.
- Kunci sesi ada di `auth_info/auth.key` — **jangan dibackup**: backup sesi tetap aman hanya jika kunci tidak ikut tersalin (backup.sh sudah mengecualikannya). Hapus folder `auth_info/` untuk memaksa login ulang.
- Bot hanya melayani grup dari link yang diizinkan (lihat [Cara Bot Masuk Grup](alur-jadwal.md#cara-bot-masuk-grup-hanya-link-yang-diizinkan)).
- Anggota grup: simpan nomor bot di kontak, lalu setiap peserta kirim di grup:
  ```
  !lapor Budi Santoso
  ```

> **Hanya boleh satu instance bot berjalan sekaligus.** Jika dijalankan dua proses `node index.js` sekaligus dengan session yang sama, WhatsApp akan menutup koneksi salah satunya (error `replaced`). Gunakan pengelola proses (NSSM, PM2, systemd) atau hentikan satu instance sebelum memulai yang lain.

> **Pengendali bot = admin grup.** Perintah `!check` bisa dipakai admin grup di dalam grup, maupun dari DM ke bot. Pesan `fromMe` (dikirim dari HP nomor bot sendiri, diawali `!`) juga tetap diproses — balasan otomatis bot tidak pernah diawali `!`, jadi aman dari loop.

> **Admin bisa menjalankan SEMUA perintah**, termasuk dari DM (private chat): `!lapor` dan `!check` dari DM akan bekerja (untuk `!check` dari DM, bot memproses semua grup yang terdaftar; syarat: pengirim adalah admin minimal satu grup terdaftar).

> **DM (private chat) diblokir total di versi ini.** Bot tidak menerima pesan/perintah apapun dari private chat (index.js line 64-65). Semua perintah harus dikirim di grup.

## Menjalankan di Produksi

### Windows Server (NSSM + Task Scheduler) — Direkomendasikan

Lihat [Migrasi Windows](migrasi-windows.md) untuk panduan lengkap:
- NSSM service: crash restart (10s delay) + boot autostart
- Task Scheduler: lapisan ke-2 boot autostart + backup harian
- Health endpoint: `http://localhost:3001/health`

### Linux (systemd)

```bash
# Gunakan file service yang sudah ada di repo
sudo cp whatsapp-report-bot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now whatsapp-report-bot
```

Backup timer: `whatsapp-report-backup.timer` (6 jam sekali)

### PM2 (Alternatif)

```bash
pm2 start index.js --name wa-bot
pm2 save
pm2 startup  # untuk autostart boot
```

---

## Verifikasi Pasca-Install

```bash
# Health check
curl -s http://localhost:3001/health | jq .

# Harus keluar:
# {
#   "status": "healthy",
#   "wa_connected": true,
#   "groups_served": 3,
#   "bot_jid": "6283164457305:5@s.whatsapp.net",
#   ...
# }
```

## Troubleshooting Install

| Gejala | Solusi |
|---|---|
| `node index.js` minta QR terus | Hapus `auth_info/`, pastikan nomor benar, coba pairing code |
| `npm install` gagal | Pastikan Node.js 18+, hapus `node_modules package-lock.json`, coba lagi |
| Bot join grup tapi tidak balas | Pastikan link grup ada di `config.json` → `allowed_group_links` |
| DM tidak terkirim (Error 463) | Simpan nomor bot di kontak peserta, atau kirim `!lapor` pertama kali dari bot |