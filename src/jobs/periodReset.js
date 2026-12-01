/**
 * Bersihkan data periode lama (dijalankan tiap tick).
 * Hapus periode HANYA jika tidak dipakai grup mana pun. Data grup lain tetap aman.
 */
export default {
  name: 'periodReset',
  async run(now, { db, time }) {
    const groups = db.get('meta', 'groups', [])
    const active = new Set()
    for (const gid of groups) {
      const state = time.scheduleState(now, time.groupSchedule(gid))
      if (state) active.add(state.periodId)
    }

    for (const p of db.keys('reports')) {
      if (active.has(p)) continue
      db.del('reports', p)
      console.log(`[periodReset] laporan periode ${p} dibersihkan`)
    }

    for (const p of db.keys('flags')) {
      if (active.has(p)) continue
      db.del('flags', p)
      console.log(`[periodReset] flag periode ${p} dibersihkan`)
    }
  },
}
