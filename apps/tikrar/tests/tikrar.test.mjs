import test from 'node:test'
import assert from 'node:assert/strict'
import { SURAHS, JUZ_PAGES, PAGE_STARTS } from '../src/quran.js'
import * as E from '../src/engine.js'
import * as P from '../src/plan.js'

const whole = E.pageOrder(1, 30)
const total = whole.length * E.LINES
const ends = E.allEnds([], 'page', total)
const pages = r => E.pagesOf(r)

test('mushaf data is complete', () => {
  assert.equal(PAGE_STARTS.length, 604)
  assert.equal(SURAHS.length, 114)
  assert.equal(SURAHS.reduce((a, s) => a + s[1], 0), 6236)
  assert.equal(JUZ_PAGES.length, 30)
  assert.deepEqual(whole, Array.from({ length: 604 }, (_, i) => i + 1))
})

test('juz can run backwards, each read forwards', () => {
  const o = E.pageOrder(30, 29)
  assert.equal(o[0], 582); assert.equal(o[22], 604); assert.equal(o[23], 562); assert.equal(o.at(-1), 581)
})

test('days 1 to 32: rabt links everything so far, no muraja’ah', () => {
  for (let n = 1; n <= 32; n++) {
    const w = E.dayWork(ends, n)
    assert.equal(pages(w.fresh), 1); assert.equal(pages(w.rabt), n - 1); assert.equal(w.review, null)
  }
})

test('from day 33 six portions leave rabt every six days', () => {
  assert.equal(pages(E.dayWork(ends, 33).rabt), 26)
  assert.equal(E.dayWork(ends, 33).pool / 15, 6)
  assert.equal(pages(E.dayWork(ends, 38).rabt), 31)
  assert.equal(E.dayWork(ends, 39).pool / 15, 12)
  assert.equal(E.dayWork(ends, 45).pool / 15, 18)
  assert.equal(pages(E.dayWork(ends, 604).review), 96)
})

for (const size of E.SIZES.map(s => s.id)) {
  test(`${size}: every six-day cycle covers all of muraja’ah once, with no gap`, () => {
    const e = E.allEnds([], size, total)
    for (let start = 33; start < e.length + 80; start += 6) {
      let pos = 0
      for (let n = start; n < start + 6; n++) {
        const w = E.dayWork(e, n)
        assert.equal(w.review[0], pos); pos = w.review[1]
        // Rabt, muraja'ah and the new portion always add up to all that is learned.
        const learned = e[Math.min(n - 1, e.length) - 1]
        assert.equal(w.pool + E.lines(w.rabt), learned)
      }
      assert.equal(pos, E.dayWork(e, start).pool)
    }
  })
}

test('after the last portion, rabt empties and muraja’ah carries on', () => {
  const w = E.dayWork(ends, 700)
  assert.equal(w.fresh, null); assert.equal(w.rabt, null); assert.equal(w.pool, total)
})

test('changing pace partway lands back on tidy boundaries', () => {
  assert.equal(E.nextEnd(0, 'half', total), 8)
  assert.equal(E.nextEnd(8, 'half', total), 15)
  assert.equal(E.nextEnd(8, 'third', total), 10)
  assert.equal(E.nextEnd(10, 'page', total), 15)
  assert.equal(E.allEnds([], 'two', 45).at(-1), 45)
})

test('labels', () => {
  const l = (a, b, o = whole) => E.runs([a, b], o).map(E.pageLabel)
  assert.deepEqual(l(0, 15), ['Page 1'])
  assert.deepEqual(l(15, 20), ['Page 2, lines 1–5'])
  assert.deepEqual(l(30, 68), ['Pages 3–5 (to line 8)'])
  assert.deepEqual(l(0, 24 * 15, E.pageOrder(30, 29)), ['Page 562', 'Pages 582–604'])
  assert.equal(E.ayahLabel({ from: 3, to: 3 }), 'Al-Baqarah 6–16')
  assert.equal(E.ayahLabel({ from: 1, to: 1 }), 'Al-Fatihah 1–7')
  assert.equal(E.ayahLabel({ from: 604, to: 604 }), 'Al-Ikhlas 1 – An-Nas 6')
})

test('a day closes only when all of it is done, and missed days wait', () => {
  const on = d => new Date(2026, 11, d, 12)
  let p = P.newPlan({ track: 'hifz', from: 1, to: 30, size: 'page' })
  assert.equal(P.finishDay(p, on(1)), p)
  p.today.count = 39; assert.equal(P.read(p, on(1)).ready, false)
  p.today.count = 40; p = P.finishDay(p, on(1))
  assert.deepEqual(p.ends, [15])
  assert.equal(P.read(p, on(1)).finishedToday, true)
  assert.equal(P.read(p, on(9)).day, 2, 'eight days away is still day 2')
  p.today.count = 40; assert.equal(P.read(p, on(9)).ready, false, 'rabt is still to do')
  p.today.rabt = true; assert.equal(P.finishDay(p, on(9)).days.length, 2)
})

test('the muraja’ah track repeats 30 times', () => {
  assert.equal(P.read(P.newPlan({ track: 'murajaah', from: 1, to: 1, size: 'page' })).reps, 30)
})

test('the day turns at 3am', () => {
  assert.equal(E.dateKey(new Date(2026, 11, 2, 1)), '2026-12-01')
  assert.equal(E.dateKey(new Date(2026, 11, 2, 4)), '2026-12-02')
})

test('a finished plan keeps going, and its backup restores exactly', () => {
  let p = P.newPlan({ track: 'hifz', from: 30, to: 30, size: 'two' })
  for (let i = 1; i <= 60; i++) {
    p.today = { perfected: true, count: 40, rabt: true, review: true }
    p = P.finishDay(p, new Date(2026, 0, i, 12))
  }
  assert.equal(p.days.length, 60)
  assert.equal(P.read(p, new Date(2026, 5, 1)).work.fresh, null)
  assert.deepEqual(P.fromFile(P.toFile(p)), p)
})

test('bad backups are refused', () => {
  const p = P.newPlan({ track: 'hifz', from: 1, to: 30, size: 'page' })
  const file = plan => JSON.stringify({ kind: 'maqsid-tikrar', plan })
  for (const t of ['', '{}', 'null', JSON.stringify(p), file({ ...p, track: 'toString' }), file({ ...p, from: 0 }),
    file({ ...p, ends: [15, 10], days: ['2026-01-01', '2026-01-02'] }), file({ ...p, ends: [], days: ['2026-01-01'] }),
    file({ ...p, days: ['<b>'], ends: [15] })]) assert.equal(P.fromFile(t), null, t)
})

test('muraja’ah offers 1 to 4 pages a day, and keeps a plan’s older size', () => {
  const ids = (...a) => E.sizesFor(...a).map(s => s.id)
  assert.deepEqual(ids('murajaah'), ['page', 'two', 'three', 'four'])
  assert.deepEqual(ids('murajaah', 'half'), ['half', 'page', 'two', 'three', 'four'])
  assert.deepEqual(ids('hifz'), ['third', 'half', 'page', 'two'])
  assert.equal(E.allEnds([], 'three', total).length, 202)
  assert.equal(E.allEnds([], 'four', total).length, 151)
  for (const t of Object.values(E.TRACKS)) assert.ok(t.sizes.includes(t.size))
})
