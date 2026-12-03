import { readFileSync, writeFileSync, renameSync, copyFileSync } from 'node:fs'
import { config } from './config.js'

const data = { collections: {} }

function dataFile() {
  return process.env.BOT_DATA_FILE || config.data_file
}

export function load() {
  try {
    const raw = JSON.parse(readFileSync(dataFile(), 'utf8'))
    if (raw && raw.collections) Object.assign(data.collections, raw.collections)
  } catch (err) {
    if (err?.code === 'ENOENT') return save() // file belum ada: buat kosong (run pertama)
    // File rusak jangan pernah ditimpa oleh data kosong: simpan bukti, mulai kosong, operator pulihkan manual.
    const bad = `${dataFile()}.corrupt-${Date.now()}`
    try { copyFileSync(dataFile(), bad) } catch {}
    console.error(`[db] ${dataFile()} tidak terbaca (${err?.message}). Salinan di ${bad}; mulai dengan data kosong.`)
  }
}

export function save() {
  const lockFile = dataFile() + '.lock'
  // Cek apakah save sedang berjalan oleh instance lain
  try { if (existsSync(lockFile)) { console.log('[db] Save skipped: previous save still in progress'); return } } catch {}
  // Tandai bahwa save sedang berjalan
  try { writeFileSync(lockFile, '', { mode: 0o600 }) } catch {}
  const tmp = `${dataFile()}.tmp`
  // Versi sebelumnya disimpan dulu: salah-timpa (file diedit luar / instance basi) masih bisa dipulihkan.
  try { copyFileSync(dataFile(), `${dataFile()}.prev`) } catch {}
  writeFileSync(tmp, JSON.stringify(data, null, 2))
  renameSync(tmp, dataFile())
  // Hapus lock file
  try { unlinkSync(lockFile) } catch {}
}

function col(name) {
  if (!data.collections[name]) data.collections[name] = {}
  return data.collections[name]
}

export function get(name, key, fallback) {
  const c = col(name)
  return key in c ? c[key] : fallback
}

export function set(name, key, value) {
  col(name)[key] = value
  save()
}

export function del(name, key) {
  const c = col(name)
  if (key in c) {
    delete c[key]
    save()
  }
}

export function clear(name) {
  data.collections[name] = {}
  save()
}

/** Daftar semua kunci pada sebuah koleksi. */
export function keys(name) {
  return Object.keys(col(name))
}