import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const dir = mkdtempSync(path.join(tmpdir(), 'db-test-'))
process.env.BOT_DATA_FILE = path.join(dir, 'data.json')

const { load, get, set, del, clear, save, keys } = await import('../src/db.js')

test('load: file kosong/belum ada -> dibuat', () => {
  load()
  assert.equal(get('reports', '2026-08-17', null), null)
  assert.ok(existsSync(process.env.BOT_DATA_FILE))
})

test('set/get/del: siklus penyimpanan dasar', () => {
  set('reports', '2026-08-17', { a: 1 })
  assert.deepEqual(get('reports', '2026-08-17'), { a: 1 })
  assert.equal(get('reports', 'tidak-ada', 'fallback'), 'fallback')
  del('reports', '2026-08-17')
  assert.equal(get('reports', '2026-08-17', null), null)
})

test('persistensi: tersimpan ke file, terbaca setelah load ulang', () => {
  set('names', '6281111@s.whatsapp.net', 'Budi')
  const raw = JSON.parse(readFileSync(process.env.BOT_DATA_FILE, 'utf8'))
  assert.equal(raw.collections.names['6281111@s.whatsapp.net'], 'Budi')
})

test('keys: daftar kunci koleksi', () => {
  set('reports', '2026-08-17', { a: 1 })
  set('reports', '2026-09-01', { b: 2 })
  assert.deepEqual(keys('reports').sort(), ['2026-08-17', '2026-09-01'])
  assert.deepEqual(keys('kosong'), [])
})

test('clear: koleksi dikosongkan', () => {
  set('flags', 'x', { y: 1 })
  clear('flags')
  assert.equal(get('flags', 'x', 'ada'), 'ada')
})

test('restart data: isi file lama tetap setelah load() baru', () => {
  const prev = readFileSync(process.env.BOT_DATA_FILE, 'utf8')
  load()
  const raw = JSON.parse(readFileSync(process.env.BOT_DATA_FILE, 'utf8'))
  assert.ok(prev.length > 0)
  assert.deepEqual(raw.collections, JSON.parse(prev).collections)
})

test('load: file rusak -> disimpan sebagai .corrupt, tidak pernah ditimpa', () => {
  const f = process.env.BOT_DATA_FILE
  const good = readFileSync(f, 'utf8')
  const broken = '{"collections": {rusak tanpa penutup'
  writeFileSync(f, broken)
  load()
  const corrupts = readdirSync(dir).filter((n) => n.startsWith('data.json.corrupt-'))
  assert.equal(corrupts.length, 1)
  assert.equal(readFileSync(path.join(dir, corrupts[0]), 'utf8'), broken)
  assert.equal(readFileSync(f, 'utf8'), broken) // load() tidak menimpa file rusak
  writeFileSync(f, good) // pulihkan untuk test berikutnya
  load()
})

test('save: versi sebelumnya tersimpan di .prev untuk pemulihan salah-timpa', () => {
  set('names', 'prev-test@s.whatsapp.net', 'A')
  set('names', 'prev-test@s.whatsapp.net', 'B')
  const prev = JSON.parse(readFileSync(`${process.env.BOT_DATA_FILE}.prev`, 'utf8'))
  assert.equal(prev.collections.names['prev-test@s.whatsapp.net'], 'A')
  const cur = JSON.parse(readFileSync(process.env.BOT_DATA_FILE, 'utf8'))
  assert.equal(cur.collections.names['prev-test@s.whatsapp.net'], 'B')
})

test.after(() => rmSync(dir, { recursive: true, force: true }))