import * as db from '../db.js'
import { reply } from '../bot.js'

export default [
  {
    name: 'bantuan',
    aliases: ['help', 'menu'],
    permission: 'all',
    async run(sock, m) {
      const lines = [
        '*Bantuan Bot Laporan*',
        'Simpan nomor bot di kontak sebelum kirim !lapor pertama kali',        
        '',
      ]

      // Ambil info siklus dari data.json groups settings
      let periodInfo = ''
      if (m.isGroup) {
        const groups = db.get('meta', 'groups', [])
        const gid = m.jid
        if (groups.includes(gid)) {
          const groupSettings = db.get('settings', 'groups', {})[gid] || {}
          const cadence = groupSettings.cadence || 'semimonthly'
          if (cadence === 'semimonthly') {
            periodInfo = 'Periode laporan: (1-3) dan (15-17) setiap bulan'
          } else if (cadence === 'daily') {
            periodInfo = 'Periode laporan: setiap hari'
          } else if (cadence === 'weekly') {
            periodInfo = 'Periode laporan: setiap minggu'
          } else if (cadence === 'monthly') {
            periodInfo = 'Periode laporan: setiap bulan'
          } else {
            periodInfo = 'Periode laporan: sesuai konfigurasi'
          }
        } else {
          periodInfo = 'Periode laporan: 2x sebulan, otomatis.'
        }
      } else {
        periodInfo = 'Periode laporan: 2x sebulan, otomatis.'
      }

      lines.push(periodInfo)
      lines.push('')
      lines.push('!lapor <kode_perusahaan>, <nama>')
      lines.push('  Contoh: !lapor kode perusahaan, nama')
      lines.push('')
      lines.push('!check')
      lines.push('  (Admin) Lihat list siapa yang sudah/belum lapor')
      lines.push('')
      lines.push('!bantuan')
      lines.push('  Tampilkan bantuan ini')
      lines.push('')
      return reply(sock, m, lines.join('\n'))
    },
  },
]