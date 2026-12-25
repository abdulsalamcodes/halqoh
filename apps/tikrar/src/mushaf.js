// The Quran text by page, and the ayah-by-ayah repetition steps. No UI here.
//
// The text is quran-uthmani.txt, a verbatim copy from the Tanzil Project
// (https://tanzil.net, CC BY 3.0). It must never be edited: the tests check it.
// Only its page breaks follow the Madani mushaf, not the lines within a page.
import { SURAHS, PAGE_STARTS, JUZ_PAGES, PAGES } from './quran.js'

const LINES = 15
const OFFSETS = SURAHS.reduce((o, s) => [...o, o.at(-1) + s[1]], [0])
export const AYAHS = OFFSETS.at(-1)

/** Position of an ayah in the whole Quran, from 0. */
export const indexOf = (surah, ayah) => OFFSETS[surah - 1] + ayah - 1
const FIRST = [...PAGE_STARTS.map(([s, a]) => indexOf(s, a)), AYAHS]

/** Reads the Tanzil file. Throws unless every ayah is there, in order. */
export function parse(file) {
  const ayahs = []
  for (const line of file.split('\n')) {
    if (!/^\d/.test(line)) continue
    const [s, a, text] = line.split('|')
    const surah = +s, ayah = +a
    if (indexOf(surah, ayah) !== ayahs.length || !text) throw new Error('Quran text is incomplete')
    // Tanzil writes the basmalah before the first ayah of a surah. It is an
    // ayah only in Al-Fatihah, so elsewhere it gets its own line.
    const cut = ayah === 1 && surah !== 1 && surah !== 9 ? text.split(' ', 4).join(' ').length : 0
    ayahs.push({ i: ayahs.length, surah, ayah, basmalah: text.slice(0, cut), text: text.slice(cut).trim() })
  }
  if (ayahs.length !== AYAHS) throw new Error('Quran text is incomplete')
  return ayahs
}

/** The page an ayah (by position) is on. */
export function pageOf(i) {
  let lo = 1, hi = PAGES
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (FIRST[mid - 1] <= i) lo = mid
    else hi = mid - 1
  }
  return lo
}
export const surahPage = s => pageOf(indexOf(s, 1))
export const juzOf = page => JUZ_PAGES.findLastIndex(p => p <= page) + 1

/** Positions of the ayahs on a page. */
export const onPage = page => Array.from({ length: FIRST[page] - FIRST[page - 1] }, (_, n) => FIRST[page - 1] + n)

/**
 * The ayahs to offer for a portion, and which of them it most likely covers.
 * Whole pages are exact. Part of a page is an estimate from the length of the
 * text, so the person can correct it.
 */
export function portionAyahs(portion, ayahs) {
  const list = [], inside = []
  for (const r of portion) {
    for (let p = r.from; p <= r.to; p++) {
      const top = p === r.from ? r.top : 0, bottom = p === r.to ? r.bottom : LINES
      const here = onPage(p).map(i => ayahs[i])
      const heads = here.filter(a => a.ayah === 1).length
      const perLine = here.reduce((n, a) => n + a.text.length, 0) / Math.max(1, LINES - 2 * heads)
      let line = 0
      const spans = here.map(a => {
        if (a.ayah === 1) line += 2
        const from = line
        return [from, line += a.text.length / perLine]
      })
      let hit = here.map((_, n) => { const mid = (spans[n][0] + spans[n][1]) / 2; return mid >= top && mid < bottom })
      if (!hit.some(Boolean)) {
        const n = spans.findIndex(s => s[1] > (top + bottom) / 2)
        hit = hit.map((_, k) => k === (n < 0 ? hit.length - 1 : n))
      }
      here.forEach((a, n) => { list.push(a.i); inside.push(hit[n]) })
    }
  }
  return { list, from: inside.indexOf(true), to: inside.lastIndexOf(true), exact: portion.every(r => r.top === 0 && r.bottom === LINES) }
}

/**
 * The steps for learning ayahs: each small group, then a join from the start
 * of the page. When a later page is done, one more join covers everything so
 * far. `pages` holds the page of each ayah; a step is { from, to, join }.
 */
export function drillSteps(pages, group, join) {
  const steps = []
  for (let from = 0, start = 0; from < pages.length;) {
    if (pages[from] !== pages[start]) start = from
    let to = from
    while (to + 1 < pages.length && to + 1 - from < group && pages[to + 1] === pages[from]) to++
    steps.push({ from, to, join: false })
    if (join) {
      if (from > start) steps.push({ from: start, to, join: true })
      if (start > 0 && pages[to + 1] !== pages[to]) steps.push({ from: 0, to, join: true })
    }
    from = to + 1
  }
  return steps
}

// ── What the reader remembers on this device ──────────────────────────────
export const READER_KEY = 'maqsid_tikrar_reader'
export const GROUPS = [1, 2, 3, 5]
export const REPEATS = [3, 5, 7, 10, 20]
export const TEXT_SIZES = [22, 26, 31, 37]

const int = (n, a, b, or) => (Number.isInteger(n) && n >= a && n <= b ? n : or)

/** Cleans saved reader settings; anything odd falls back to the default. */
export function readerState(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}
  const drill = d => (d && typeof d.key === 'string'
    ? { key: d.key, from: int(d.from, 0, AYAHS, 0), to: int(d.to, 0, AYAHS, 0), step: int(d.step, 0, AYAHS * 3, 0), count: int(d.count, 0, 19, 0) }
    : null)
  return {
    page: int(r.page, 1, PAGES, 1),
    text: int(r.text, 0, TEXT_SIZES.length - 1, 1),
    group: GROUPS.includes(r.group) ? r.group : 1,
    reps: REPEATS.includes(r.reps) ? r.reps : 10,
    join: r.join !== false,
    portion: drill(r.portion),
    free: drill(r.free),
  }
}
