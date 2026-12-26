import test from 'node:test'
import assert from 'node:assert/strict'
import { fitLines } from '../src/fit.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { SURAHS, PAGE_STARTS } from '../src/quran.js'
import * as M from '../src/mushaf.js'

const raw = readFileSync(new URL('../src/quran-uthmani.txt', import.meta.url), 'utf8')
const ayahs = M.parse(raw)

test('the Quran text is the untouched Tanzil file', () => {
  // If Tanzil publishes a correction, download it again and update this hash.
  assert.equal(createHash('sha256').update(raw).digest('hex'), '7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326')
  assert.match(raw, /Copyright \(C\) 2007-\d+ Tanzil Project/)
})

test('what is shown is every ayah in the file, letter for letter', () => {
  assert.equal(ayahs.length, 6236)
  const file = raw.split('\n').filter(l => /^\d/.test(l))
  ayahs.forEach((a, i) => assert.equal(`${a.surah}|${a.ayah}|${a.basmalah ? a.basmalah + ' ' : ''}${a.text}`, file[i]))
})

test('the basmalah stands apart in 112 surahs, not Al-Fatihah or At-Tawbah', () => {
  const plain = t => t.replace(/[^\u0621-\u064A\u0671]/g, '').replace(/ـ/g, '')
  const heads = ayahs.filter(a => a.basmalah)
  assert.equal(heads.length, 112)
  for (const a of heads) { assert.equal(plain(a.basmalah), plain(ayahs[0].text)); assert.ok(a.text) }
  assert.equal(ayahs[0].basmalah, ''); assert.equal(ayahs[M.indexOf(9, 1)].basmalah, '')
})

test('an incomplete text is refused', () => {
  assert.throws(() => M.parse('')); assert.throws(() => M.parse('<!doctype html>'))
  assert.throws(() => M.parse(raw.replace(/^2\|5\|.*\n/m, ''))); assert.throws(() => M.parse(raw.slice(0, 500000)))
})

test('pages hold every ayah once and agree with the page table', () => {
  const all = Array.from({ length: 604 }, (_, i) => M.onPage(i + 1))
  assert.deepEqual(all.flat(), ayahs.map(a => a.i))
  all.forEach((p, i) => { assert.equal(M.pageOf(p[0]), i + 1); assert.equal(M.pageOf(p.at(-1)), i + 1) })
  assert.deepEqual([1, 2, 9, 114].map(M.surahPage), [1, 2, 187, 604])
  assert.deepEqual([1, 21, 22, 604].map(M.juzOf), [1, 1, 2, 30])
})

test('parts of a page share out its ayahs with none missed', () => {
  for (let p = 1; p <= 604; p++) for (const cuts of [[0, 5, 10, 15], [0, 8, 15]]) {
    const seen = new Set()
    for (let k = 1; k < cuts.length; k++) {
      const r = M.portionAyahs([{ from: p, to: p, top: cuts[k - 1], bottom: cuts[k] }], ayahs)
      assert.ok(r.from >= 0 && r.to >= r.from && !r.exact)
      r.list.slice(r.from, r.to + 1).forEach(i => seen.add(i))
    }
    assert.equal(seen.size, M.onPage(p).length, `page ${p}`)
  }
  const whole = M.portionAyahs([{ from: 3, to: 4, top: 0, bottom: 15 }], ayahs)
  assert.ok(whole.exact); assert.equal(whole.from, 0); assert.equal(whole.to, whole.list.length - 1)
})

test('ayah steps: learn, join on the page, then join the pages', () => {
  const show = (...a) => M.drillSteps(...a).map(s => `${s.join ? 'j' : ''}${s.from}-${s.to}`).join(' ')
  assert.equal(show([1, 1, 1], 1, true), '0-0 1-1 j0-1 2-2 j0-2')
  assert.equal(show([1, 1, 1], 1, false), '0-0 1-1 2-2')
  assert.equal(show([1, 1, 1, 1, 1], 2, true), '0-1 2-3 j0-3 4-4 j0-4')
  assert.equal(show([1, 1, 2, 2], 1, true), '0-0 1-1 j0-1 2-2 3-3 j2-3 j0-3')
  assert.equal(show([1, 1, 2], 3, true), '0-1 2-2 j0-2')
  assert.equal(show([1], 5, true), '0-0'); assert.equal(show([], 1, true), '')
})

test('saved reader settings are cleaned', () => {
  const d = M.readerState()
  assert.deepEqual([d.page, d.group, d.reps, d.join, d.hifz], [1, 1, 10, true, null])
  const r = M.readerState({ page: 900, text: 'x', group: 4, reps: 7, join: false, portion: { key: 'k', step: -3, count: 2 } })
  assert.deepEqual([r.page, r.text, r.group, r.reps, r.join], [1, 1, 1, 7, false])
  assert.deepEqual(r.murajaah, r.hifz)
  assert.deepEqual(r.hifz, { key: 'k', from: 0, to: 0, step: 0, count: 2 })
  for (const bad of [null, 5, 'x', []]) assert.equal(M.readerState(bad).page, 1)
})

test('printed lines hold the whole text, untouched, on every page', () => {
  for (let page = 1; page <= 604; page++) {
    const lines = M.pageLines(page, ayahs)
    assert.equal(lines.length, page < 3 ? 8 : 15, `page ${page}`)
    const text = new Map(), ends = []
    for (const { parts } of lines) for (const p of parts ?? []) {
      if (p.text) text.set(p.i, [...(text.get(p.i) ?? []), p.text])
      if (p.end) ends.push(p.i)
    }
    assert.deepEqual([...text].map(([i, t]) => [i, t.join(' ')]), M.onPage(page).map(i => [i, ayahs[i].text]), `page ${page}`)
    assert.deepEqual(ends, M.onPage(page), `each number once, page ${page}`)
  }
})

test('every surah has one title, and a basmalah unless it is 1 or 9', () => {
  const lines = Array.from({ length: 604 }, (_, n) => M.pageLines(n + 1, ayahs)).flat()
  assert.deepEqual(lines.flatMap(l => l.surah ?? []), Array.from({ length: 114 }, (_, n) => n + 1))
  assert.equal(lines.filter(l => l.basmalah).length, 112)
})

test('page 265 breaks where the 1405H print does', () => {
  // The last ayah on each line, and whether its number is on that line.
  const last = M.pageLines(265, ayahs).map(l => { const p = l.parts.at(-1); return ayahs[p.i].ayah + (p.end ? '.' : '') })
  assert.deepEqual(last, ['53', '54', '55', '56', '57', '59', '60', '62', '63', '65', '65', '66', '67', '69', '70.'])
})

test('a page fits the width: short lines spread, long ones tighten a little', () => {
  const { size, lines } = fitLines([{ width: 20, gaps: 10 }, { width: 14, gaps: 7 }, { width: 6, gaps: 3, centred: true }], 360)
  const across = (w, g, l) => (w * size + g * l.gap) * l.scale
  assert.ok(Math.abs(across(20, 10, lines[0]) - 360) < 0.01 && lines[0].scale >= 0.919)
  assert.ok(Math.abs(across(14, 7, lines[1]) - 360) < 0.01)
  assert.deepEqual(lines[2], { gap: 0, scale: 1 })
})

test('each translation is whole, credited, and in the ayahs’ order', () => {
  for (const lang of Object.keys(M.LANGS)) {
    const t = JSON.parse(readFileSync(new URL(`../src/meanings/${lang}.json`, import.meta.url), 'utf8'))
    assert.equal(t.ayahs.length, ayahs.length, lang)
    assert.ok(t.ayahs.every(a => a[0].trim() && a.length <= 2), lang)
    assert.match(t.version, /^\d+\.\d+\.\d+$/)
    assert.ok(t.title && t.key)
  }
})
