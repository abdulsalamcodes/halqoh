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
  const book = P.newBook(p)
  assert.deepEqual(P.fromFile(P.toFile(book)), book)
  assert.equal(P.suggestJuz(p, new Date(2026, 5, 1)).from, 1)
})

test('bad backups are refused', () => {
  const p = { v: 1, weak: [], ...P.newPlan({ track: 'hifz', from: 1, to: 30, size: 'page' }) }
  const file = plan => JSON.stringify({ kind: 'maqsid-tikrar', plan })
  assert.ok(P.fromFile(file(p)), 'the same file without a fault is accepted')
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

const plan = (track, from, to, size = 'page') => P.newPlan({ track, from, to, size })
/** A plan with n days finished, the last on the nth of January. */
function after(n, p) {
  for (let i = 1; i <= n; i++) p = P.finishDay({ ...p, today: { perfected: true, count: 40, rabt: true, review: true } }, new Date(2026, 0, i, 12))
  return p
}
const later = new Date(2026, 6, 1, 12)

test('a version 1 plan, saved or in a backup, becomes a book with nothing lost', () => {
  const { paused, ...old } = after(40, plan('hifz', 1, 30))
  old.today = { perfected: true, count: 17, rabt: true, review: false }
  const book = P.check({ v: 1, ...old, weak: [9, 3], backup: 35 })
  assert.deepEqual(book, { v: 2, plans: [{ ...old, paused: false }], weak: [3, 9], backup: 35 })
  assert.equal(P.dayCount(book), 40)
  assert.deepEqual(P.fromFile(JSON.stringify({ kind: 'maqsid-tikrar', plan: { v: 1, ...old, weak: [9, 3], backup: 35 } })), book)
  assert.deepEqual(P.check(JSON.parse(JSON.stringify(book))), book)
})

test('two masaar move on separately, and a shared day counts once', () => {
  let book = P.withPlan(P.newBook(plan('murajaah', 1, 10)), after(3, plan('hifz', 11, 30)))
  assert.deepEqual(book.plans.map(p => p.track), ['hifz', 'murajaah'])
  book = P.withPlan(book, after(5, book.plans[1]))
  assert.deepEqual(book.plans.map(p => P.read(p, later).day), [4, 6])
  assert.equal(P.dayCount(book), 5)
  assert.deepEqual(P.fromFile(P.toFile(book)), book)
})

test('a book never holds the same track or the same juz twice', () => {
  const book = (...plans) => P.check({ v: 2, plans, weak: [], backup: 0 })
  assert.ok(book(plan('hifz', 30, 11), plan('murajaah', 1, 10)))
  assert.equal(book(plan('hifz', 1, 5), plan('hifz', 6, 9)), null)
  assert.equal(book(plan('hifz', 1, 5), plan('murajaah', 5, 9)), null)
  assert.equal(book(), null)
})

test('a second masaar is offered the juz the first leaves free', () => {
  const of = (...a) => P.suggestJuz(plan('hifz', ...a), later)
  assert.deepEqual(of(11, 30), { from: 1, to: 10 })
  assert.deepEqual(of(30, 26), { from: 1, to: 25 })
  assert.deepEqual(of(5, 10), { from: 11, to: 30 })
  assert.deepEqual(of(1, 30), { from: 30, to: 30 }, 'the last one it has not reached')
  assert.deepEqual(of(30, 1), { from: 1, to: 1 })
  assert.equal(P.suggestJuz(after(151, plan('murajaah', 1, 30, 'four')), later), null)
})

test('juz already begun stay, and those ahead can move, keeping all progress', () => {
  for (const [from, to] of [[1, 30], [30, 1]]) {
    const p = after(25, plan('hifz', from, to))
    const { begun, ahead } = P.juzHeld(p, later)
    assert.equal(begun.length + ahead.length, 30)
    assert.deepEqual(begun, from === 1 ? [1, 2] : [30, 29])
    const less = P.giveUp(p, ahead.at(-3), ahead.at(-1))
    assert.equal(less.to, ahead.at(-4))
    assert.deepEqual(P.read(less, later).work, P.read(p, later).work, 'today does not change')
    assert.ok(P.check({ v: 2, plans: [less, plan('murajaah', ahead.at(-3), ahead.at(-1))], weak: [], backup: 0 }))
    assert.equal(P.giveUp(p, 31, 31), p)
  }
})

test('the combined time is the sum of both days', () => {
  const a = plan('hifz', 11, 30, 'third'), b = plan('murajaah', 1, 10)
  const one = (p, n) => E.minutes(E.dayWork(P.read(p, later).ends, n), P.read(p, later).reps)
  const t = P.together(a, b, later)
  assert.equal(t.first, one(a, 1) + one(b, 1))
  assert.ok(t.fullest >= Math.max(...[1, 50, 100, 200].map(n => one(a, n) + one(b, n))))
})

test('removing one masaar keeps the other going', () => {
  const book = { ...P.withPlan(P.newBook(after(9, plan('hifz', 11, 30))), { ...after(4, plan('murajaah', 1, 10)), paused: true }), backup: 9 }
  const rest = P.without(book, 'hifz')
  assert.deepEqual(rest.plans.map(p => [p.track, p.paused, p.days.length]), [['murajaah', false, 4]])
  assert.equal(rest.backup, 4)
})
