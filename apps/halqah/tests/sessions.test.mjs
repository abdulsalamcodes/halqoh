import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// sessions.js imports JSON the Vite way; load the pieces by hand for Node.
const src = readFileSync(new URL('../src/lib/sessions.js', import.meta.url), 'utf8')
  .replace(/^import saved .*$/m, 'const saved = { sessions: [] }')
const { isRamadan, isRamadanOnly, isRegular, visibleSessions } = await import('data:text/javascript,' + encodeURIComponent(src))
const data = JSON.parse(readFileSync(new URL('../src/data/sessions.json', import.meta.url), 'utf8')).sessions

test('Ramadan is detected from the Islamic calendar', () => {
  assert.equal(isRamadan(new Date('2026-03-01T12:00:00Z')), true)   // 12 Ramadan 1447
  assert.equal(isRamadan(new Date('2026-12-18T12:00:00Z')), false)  // Rajab 1448
})

test('Ramadan-only sessions show only in Ramadan', () => {
  const regular = data.filter(isRegular)
  const ramadanOnly = regular.filter(isRamadanOnly).length
  assert.ok(ramadanOnly > 0)
  assert.equal(visibleSessions(data, new Date('2026-03-01T12:00:00Z')).length, regular.length)
  assert.equal(visibleSessions(data, new Date('2026-12-18T12:00:00Z')).length, regular.length - ramadanOnly)
})

test('saved list has no repeated session ids', () => {
  assert.equal(new Set(data.map(s => s.id)).size, data.length)
})

test('tafsir classes are Ramadan-only unless marked all-year', () => {
  assert.equal(isRamadanOnly({ title: 'Tefseer of the Quran' }), true)
  assert.equal(isRamadanOnly({ title: 'Explanation of Suratul Hajj' }), true)
  assert.equal(isRamadanOnly({ title: 'Tafseer of the Quran', season: 'all-year' }), false)
  assert.equal(isRamadanOnly({ title: 'Explanation of Al-Adab Al-Mufrad' }), false)
})

test('one-time sessions are hidden', () => {
  const weekly = { title: 'x', status: 'published', created_at: '1', schedule: { type: 'recurring', recurring: { days: [1] } } }
  const once = { ...weekly, schedule: { type: 'one-time', one_time: {}, recurring: { days: [] } } }
  assert.equal(isRegular(weekly), true)
  assert.equal(isRegular(once), false)
  assert.equal(visibleSessions([weekly, once], new Date('2026-12-18T12:00:00Z')).length, 1)
})
