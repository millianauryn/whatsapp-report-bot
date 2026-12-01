# Perintah (di grup, awalan ``)

## Daftar Perintah

| Perintah | Izin | Fungsi |
| --- | --- | --- |
| `!lapor <nama>` | Semua (sesuai hak akses grup) | Mengirim laporan ke grup target |
| `!manual-lapor` | **Hanya di grup center** (`120363409120673951@g.us`) | Menyematkan laporan ke grup target dari grup center (tanpa perlu join grup target) |
| `!check` | Semua (lihat catatan di bawah) | Melihat siapa yang sudah/belum lapor |

---

### `!manual-lapor` (Barisan Baru)

**Format:** `!manual-lapor <gid_target> <lid_user> <nama> [tanggal]`

**Contoh:**
```bash
!manual-lapor 120363146493532165@g.us 204247287226396@lid PBJ Budi
!manual-lapor 120363146493532165@g.us 204247287226396@lid PBJ Budi 2026-09-15
```

**Keterangan:**
- Hanya bisa digunakan di grup **center** (`120363409120673951@g.us`)
- User **tidak perlu join** grup target
- LID harus format `@lid` atau `@s.whatsapp.net`
- Tanggal opsional format `YYYY-MM-DD` atau `YYYY-MM-DDTHH:mm:ss`
- Akan **otomatis tidak terlambat** (`late: false`)
- Laporan akan muncul di `!check` dan summary deadline grup target

**Catatan:**
- Hanya anggota grup center yang bisa memakai perintah ini
- Tidak perlu admin HakAkses

---

### `!lapor` (Fitur Lama)

| Format | Izin | Fungsi |
| --- | --- | --- |
| `!lapor <nama>` | Semua (tergudi jadwal) | Mengirim laporan ke grup target |

**Catatan:**
- Hanya bisa di grup yang terdaftar di `config.json` `allowed_group_links`
- Luar jadwal (hari 1-4 & 15-18 untuk semimonthly): Bot akan kirim info tapi tetap terima lapor jika user admin grup

---

### `!check` (Diversifikasi)

| Dari Grup | Fungsi |
| --- | --- |
| **Grup Center** (`120363409120673951@g.us`) | Menampilkan **semua grup** terdaftar dengan ringkasan laporan masing-masing |
| **Grup Lain** | Menampilkan laporan hanya dari grup itu sendiri |
| **DM** | Melihat semua grup terdaftar (sesuai izin) |

**Catatan:** Perintah `!check` dari grup center akan menggabungkan data dari semua grup terdaftar dan menampilkan ringkasan di grup center tersebut.

---

### `!bantuan`

Menampilkan bantuan singkat perintah.

---

### Hak Akses

| Skenario | Hak Akses |
| --- | --- |
| `!lapor` di grup center | ✅ Bisa digunakan semua anggota |
| `!manual-lapor` di grup center | ✅ Bisa digunakan semua anggota (tanpa admin) |
| `!check` di grup center | ✅ Menampilkan laporan dari **semua grup** |
| `!check` dari grup lain | ✅ Hanya menampilkan grup itu sendiri |
| `!lapor` / `!check` dari DM | ✅ Bisa digunakan jika user pernah chat ke bot dan simpan nomor bot di kontak |

---

### Log Lapor Real-time ke Grup Center

Setiap kali perintah `!lapor` berhasil di grup lain, bot akan mengirim notifikasi ke grup center (`120363409120673951@g.us`) berupa:

```text
📝 *[LOG LAPOR BARU]*
👤 *Nama:* [Nama Pengirim]
👥 *Grup:* [Nama Grup Asal]
🆔 *LID/JID:* [ID Pengirim]
⏰ *Waktu:* [Timestamp ISO]
```

*Laporan tersebut akan muncul di `!check` dan summary deadline grup target.*