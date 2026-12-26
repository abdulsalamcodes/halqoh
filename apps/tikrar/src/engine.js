// The Tikrar schedule. No UI and no storage here, so every rule can be tested.
//
// Positions are counted in mushaf lines (15 to a page) along the order the
// person memorises in. A plan keeps `ends`: where each finished portion ended.
//
//   New       today's portion, 40 times (hifdh) or 30 times (muraja'ah track)
//   Rabt      every earlier portion that has not moved to muraja'ah yet
//   Muraja'ah after day 32, the oldest six portions leave rabt every six days;
//             everything that has left is recited once in each six-day cycle
import { PAGES, SURAHS, JUZ_PAGES, PAGE_STARTS } from './quran.js'

export const LINES = 15
export const RABT_DAYS = 32
export const CYCLE = 6
/** A rough reading pace, used only for the time estimates. */
export const MIN_PER_PAGE = 1.5

export const TRACKS = {
  hifz:     { name: 'Hifdh', ar: 'مسار الحفظ', reps: 40, hint: 'I am memorising new portions', sizes: ['third', 'half', 'page', 'two'], size: 'page' },
  murajaah: { name: 'Muraja’ah', ar: 'مسار المراجعة', reps: 30, hint: 'I have memorised, and want mastery', sizes: ['page', 'two', 'three', 'four'], size: 'three' },
}

export const SIZES = [
  { id: 'third', label: '5 lines' },
  { id: 'half', label: 'Half a page' },
  { id: 'page', label: '1 page' },
  { id: 'two', label: '2 pages' },
  { id: 'three', label: '3 pages' },
  { id: 'four', label: '4 pages' },
]

/** The sizes a track offers, plus the one a plan already uses. */
export const sizesFor = (track, current) =>
  SIZES.filter(s => TRACKS[track].sizes.includes(s.id) || s.id === current)

/** Pages in the order they will be memorised; juz run backwards if from > to. */
export function pageOrder(from, to) {
  const step = from <= to ? 1 : -1
  const pages = []
  for (let j = from; j !== to + step; j += step) {
    const last = j === 30 ? PAGES : JUZ_PAGES[j] - 1
    for (let p = JUZ_PAGES[j - 1]; p <= last; p++) pages.push(p)
  }
  return pages
}

/** Where a portion starting at `pos` ends. Always lands on a tidy boundary. */
export function nextEnd(pos, size, total) {
  let end
  if (size === 'half') {
    const page = Math.floor(pos / LINES) * LINES
    end = pos - page < 8 ? page + 8 : page + LINES
  } else {
    const n = { third: 5, page: LINES, two: LINES * 2, three: LINES * 3, four: LINES * 4 }[size]
    end = (Math.floor(pos / n) + 1) * n
  }
  return Math.min(end, total)
}

/** Ends of every portion: the finished ones, then the rest at the current size. */
export function allEnds(done, size, total) {
  const ends = [...done]
  let pos = ends.at(-1) ?? 0
  while (pos < total) ends.push(pos = nextEnd(pos, size, total))
  return ends
}

/** What day n (from 1) asks for, as [start, end] positions, or null. */
export function dayWork(ends, n) {
  const last = ends.length
  const at = i => (i <= 0 ? 0 : ends[Math.min(i, last) - 1])
  const range = (a, b) => (b > a ? [a, b] : null)

  const blocks = n <= RABT_DAYS ? 0 : Math.floor((n - RABT_DAYS - 1) / CYCLE) + 1
  const pool = at(blocks * CYCLE)

  let review = null
  if (pool) {
    const turn = (n - RABT_DAYS - 1) % CYCLE
    // Whole pages once there is at least one for each day of the cycle.
    const grain = pool >= LINES * CYCLE ? LINES : 1
    const cut = c => (c === CYCLE ? pool : Math.round((pool * c) / CYCLE / grain) * grain)
    review = range(cut(turn), cut(turn + 1))
  }
  return {
    fresh: n <= last ? range(at(n - 1), at(n)) : null,
    rabt: range(pool, at(n - 1)),
    review,
    pool,
  }
}

export const lines = r => (r ? r[1] - r[0] : 0)
export const pagesOf = r => lines(r) / LINES

/** Rough minutes for a day, not counting the time to perfect the new portion. */
export function minutes(work, reps) {
  return (pagesOf(work.fresh) * reps + pagesOf(work.rabt) + pagesOf(work.review)) * MIN_PER_PAGE
}

/** Rough minutes still to recite today. */
export function minutesLeft(work, reps, today) {
  return (pagesOf(work.fresh) * Math.max(0, reps - today.count)
    + (today.rabt ? 0 : pagesOf(work.rabt)) + (today.review ? 0 : pagesOf(work.review))) * MIN_PER_PAGE
}

/** A range as runs of mushaf pages: [{ from, to, top, bottom }] with lines 0–15. */
export function runs(range, order) {
  if (!range) return []
  const bits = []
  for (let i = Math.floor(range[0] / LINES); i * LINES < range[1]; i++) {
    bits.push({
      from: order[i], to: order[i],
      top: Math.max(0, range[0] - i * LINES),
      bottom: Math.min(LINES, range[1] - i * LINES),
    })
  }
  bits.sort((a, b) => a.from - b.from || a.top - b.top)
  const out = []
  for (const b of bits) {
    const prev = out.at(-1)
    if (prev && prev.bottom === LINES && b.top === 0 && b.from === prev.to + 1) {
      prev.to = b.to
      prev.bottom = b.bottom
    } else out.push({ ...b })
  }
  return out
}

/** "Page 12", "Page 12, lines 1–5", "Pages 3–9", "Pages 3–9 (to line 8)". */
export function pageLabel({ from, to, top, bottom }) {
  if (from === to) {
    return top === 0 && bottom === LINES ? `Page ${from}` : `Page ${from}, lines ${top + 1}–${bottom}`
  }
  const notes = [top > 0 && `from line ${top + 1}`, bottom < LINES && `to line ${bottom}`].filter(Boolean)
  return `Pages ${from}–${to}${notes.length ? ` (${notes.join(', ')})` : ''}`
}

/** The ayahs that begin on these whole pages: "Al-Baqarah 6 – 16". */
export function ayahLabel({ from, to }) {
  const [s1, a1] = PAGE_STARTS[from - 1]
  let [s2, a2] = PAGE_STARTS[to] ?? [115, 1]
  if (a2 > 1) a2--
  else a2 = SURAHS[--s2 - 1][1]
  const name = s => SURAHS[s - 1][0]
  if (s1 !== s2) return `${name(s1)} ${a1} – ${name(s2)} ${a2}`
  return a1 === a2 ? `${name(s1)} ${a1}` : `${name(s1)} ${a1}–${a2}`
}

/** Every page a range touches, in mushaf order. */
export const pagesIn = (range, order) =>
  runs(range, order).flatMap(r => Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i))

/** The day's date key. A day runs until 3am, so late-night recitation counts. */
export function dateKey(now = new Date()) {
  const d = new Date(now)
  d.setHours(d.getHours() - 3)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
