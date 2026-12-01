import { groupMeta, nonReporters, sendText, reportListLines, getBotIdentifiers } from '../bot.js'
import { getSummaryTime } from '../time.js'

function recapLines(state, done, due, db, header, cadenceLabel, doneLabel = 'Sudah lapor', botIdentifiers = {}) {
  return [
    header,
    `Jadwal: ${cadenceLabel}`,
    `Tenggat: ${state.deadlineText} WITA`,
    '',
    ...reportListLines(done, due, db, doneLabel, botIdentifiers),
  ]
}

/**
 * Per grup, 3 jenis event (semua 1x, terkunci dengan flag):
 * - alert: tenggat lewat (DM ke yang belum lapor + recap grup). Untuk 2xsebulan
 *   menyusul 1 menit setelah reminder yang dikirim pas jam tenggat.
 * - summary harian: jam 17:00 tiap hari selama cycle (khusus 2xsebulan).
 * - summary terakhir: 23:58 di hari terakhir periode (2xsebulan & bulanan).
 */
export default {
  name: 'deadlineAlert',
  async run(now, { db, time, config, sock }) {
    if (!db.get('settings', 'alertEnabled', true)) return

    const sockObj = sock()
    if (!sockObj) return
    const { pn: myJid, lid: botLid } = getBotIdentifiers(sockObj)
    const groups = db.get('meta', 'groups', [])
    const day = time.dayKey(now)
    const t = now.getTime()

    for (const gid of groups) {
      const schedule = time.groupSchedule(gid)
      const state = time.scheduleState(now, schedule)
      if (!state) continue

      const flags = db.get('flags', state.periodId, {})
      const cadenceLabel = time.describeSchedule(schedule)

      // Summary time dari config (default 17:00), kecuali semimonthly yang sudah di-handle
      const summaryTime = time.getSummaryTime(schedule, config)
      let summaryHour = 17, summaryMinute = 0
      if (summaryTime) {
        const [h, m] = summaryTime.split(':').map(Number)
        summaryHour = h; summaryMinute = m
      }

      // Prioritas: summary harian (17:00) & summary akhir, tidak ada alert
      let event = null
      const daysMatch = !state.days || state.days.includes(day)
      if (state.hasDailySummary && daysMatch && !flags[`${gid}:summary:${day}`]) {
        const f = time.localFields(now)
        const sSummary = time.realInstantOf(f.year, f.month, f.day, summaryHour, summaryMinute)
        // Tepat jam yang dikonfigurasi (1 menit); lewat tidak terkirim. Flag mengunci 1x/hari.
        if (t >= sSummary && t < sSummary + 60_000) event = { type: 'summary', flag: `${gid}:summary:${day}` }
      }
      if (!event && state.hasFinalSummary && !flags[`${gid}:final`]) {
        if (t >= state.periodEnd - 2 * 60_000 && t < state.periodEnd) event = { type: 'final', flag: `${gid}:final` }
      }
      if (!event) continue

      let meta
      try {
        meta = await groupMeta(sockObj, gid)
      } catch (err) {
        console.error(`[deadlineAlert] Metadata gagal ${gid}, summary dilewati:`, err?.message)
        continue
      }

      // Input manual current period disimpan di key periodId sama, sehingga ikut summary.
      const reports = db.get('reports', state.periodId, {})[gid] || {}
      
      // Summary kumulatif: semua laporan dari periode mulai hingga hari ini
      const periodStartDay = state.periodStart ? time.dayKey(new Date(state.periodStart)) : 0
      const done = Object.entries(reports)
        .map(([jid, r]) => ({ jid, ...r }))
        .filter((r) => {
          if (!r.time) return false
          const rDay = time.dayKey(new Date(r.time))
          return rDay >= periodStartDay && rDay <= day
        })

      // Hitung siapa yang belum lapor berdasarkan laporan di periode (bukan filter per-hari)
      const due = nonReporters(myJid, meta, reports, botLid)

      // Kunci flag setelah kirim sukses: gagal kirim bisa coba lagi dalam window 1 menit.
      console.log(`[deadlineAlert] ${event.type} ${gid} periode ${state.periodId}`)

      const header = event.type === 'final'
        ? `*Summary Terakhir - ${state.periodLabel}*`
        : `*Summary Harian ${time.formatDateLabel(now)} - ${state.periodLabel}*`
      const isDaily = event.type === 'summary'
      const lines = recapLines(state, done, due, db, header, cadenceLabel, isDaily ? 'Sudah lapor hari ini' : undefined, { pn: myJid, lid: botLid })
      if (event.type === 'final') {
        lines.push('', 'Periode berakhir malam ini (24:00 WITA).')
        // Cari jadwal berikutnya dari akhir periode (karena saat ini masih di hari terakhir)
        const next = time.nextPeriodInfo(new Date(state.periodEnd), schedule)
        if (next) lines.push(`Laporan berikutnya: ${next.periodLabel} (tenggat ${next.deadlineText} WITA).`)
      }
      try {
        // Check otomatis = list saja, tanpa mention.
        await sendText(sockObj, gid, lines.join('\n'))
        flags[event.flag] = true
        db.set('flags', state.periodId, flags)
      } catch (err) {
        console.error(`[deadlineAlert] Gagal kirim summary di ${gid}:`, err?.message)
      }
    }
  },
}