// A person's masaar: what is saved on the device, and how a day moves it on.
import { TRACKS, SIZES, LINES, pageOrder, allEnds, dayWork, minutes, dateKey } from './engine.js'

export const KEY = 'maqsid_tikrar'
const FILE_KIND = 'maqsid-tikrar'
const freshDay = () => ({ perfected: false, count: 0, rabt: false, review: false })

/** One masaar: a track, its juz and pace, and how far it has come. */
export function newPlan({ track, from, to, size }) {
  return { track, from, to, size, ends: [], days: [], today: freshDay(), paused: false }
}

/** All that is saved: at most one masaar of each track, and shared weak pages. */
export const newBook = plan => ({ v: 2, plans: [plan], weak: [], backup: 0 })

const TRACK_ORDER = Object.keys(TRACKS)
export const withPlan = (book, plan) => ({
  ...book,
  plans: [...book.plans.filter(p => p.track !== plan.track), plan]
    .sort((a, b) => TRACK_ORDER.indexOf(a.track) - TRACK_ORDER.indexOf(b.track)),
})
/** Days with any masaar completed, counting a day with both once. */
export const dayCount = book => new Set(book.plans.flatMap(p => p.days)).size

const cache = {}
/** Everything the screens need, worked out from the saved plan. */
export function read(plan, now = new Date()) {
  const id = `${plan.from}-${plan.to}`
  const order = (cache[id] ??= pageOrder(plan.from, plan.to))
  const total = order.length * LINES
  const ends = allEnds(plan.ends, plan.size, total)
  const reps = TRACKS[plan.track].reps
  const finishedToday = plan.days.at(-1) === dateKey(now)
  const day = plan.days.length + (finishedToday ? 0 : 1)
  const work = dayWork(ends, day)
  const t = plan.today
  const ready = !finishedToday
    && (!work.fresh || t.count >= reps) && (!work.rabt || t.rabt) && (!work.review || t.review)
  return { order, total, ends, reps, day, work, finishedToday, ready, learned: plan.ends.at(-1) ?? 0 }
}

/** Closes the day. The next one opens tomorrow, or whenever they return. */
export function finishDay(plan, now = new Date()) {
  const r = read(plan, now)
  if (!r.ready) return plan
  return {
    ...plan,
    ends: r.work.fresh ? [...plan.ends, r.work.fresh[1]] : plan.ends,
    days: [...plan.days, dateKey(now)],
    today: freshDay(),
  }
}

const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b

// ── Two masaar at once ────────────────────────────────────────────────────
/** A masaar's juz, in the order it goes through them. */
export const juzOfPlan = p =>
  Array.from({ length: Math.abs(p.to - p.from) + 1 }, (_, i) => p.from + (p.from <= p.to ? i : -i))

/**
 * A masaar's juz split in two: those it has begun, which it keeps, and those
 * still ahead, which a second masaar may take over.
 */
export function juzHeld(plan, now = new Date()) {
  const { order, ends, day, total } = read(plan, now)
  const upTo = Math.max(1, Math.min(total, ends[Math.min(day, ends.length) - 1] ?? total))
  const page = order[Math.ceil(upTo / LINES) - 1]
  const all = juzOfPlan(plan)
  const n = all.findIndex(j => pageOrder(j, j).includes(page)) + 1
  return { begun: all.slice(0, n), ahead: all.slice(n) }
}

/** The masaar once these juz go to the other one: it finishes just before them. */
export function giveUp(plan, from, to) {
  const all = juzOfPlan(plan)
  const n = all.findIndex(j => j >= Math.min(from, to) && j <= Math.max(from, to))
  return n > 0 ? { ...plan, to: all[n - 1] } : plan
}

/**
 * The juz to offer a second masaar: the longest stretch the first doesn't
 * cover, or else the last juz it has not reached. Null if there are none.
 */
export function suggestJuz(plan, now = new Date()) {
  const mine = juzOfPlan(plan)
  let best = null
  for (let a = 1; a <= 30; a++) {
    let b = a
    while (b <= 30 && !mine.includes(b)) b++
    if (b > a && (!best || b - a > best.to - best.from + 1)) best = { from: a, to: b - 1 }
    a = b
  }
  if (best) return best
  const last = juzHeld(plan, now).ahead.at(-1)
  return last ? { from: last, to: last } : null
}

/** Minutes for each day still to come, until the last new portion. */
export function daysAhead(plan, now = new Date()) {
  const { ends, day, reps, finishedToday } = read(plan, now)
  const first = day + (finishedToday ? 1 : 0)
  return i => minutes(dayWork(ends, first + i), reps)
}

/** The first and fullest day when two masaar run side by side. */
export function together(a, b, now = new Date()) {
  const [x, y] = [daysAhead(a, now), daysAhead(b, now)]
  const n = Math.max(1, ...[a, b].map(p => { const r = read(p, now); return r.ends.length - r.day + 1 }))
  const days = Array.from({ length: n }, (_, i) => x(i) + y(i))
  return { first: days[0], fullest: Math.max(...days) }
}

/** Without one of its masaar. The one that stays is never left paused. */
export function without(book, track) {
  const plans = book.plans.filter(p => p.track !== track).map(p => ({ ...p, paused: false }))
  const next = { ...book, plans }
  return { ...next, backup: Math.min(book.backup, dayCount(next)) }
}

/** A clean masaar, or null if this is not one we can trust. */
function checkPlan(p) {
  if (!p || !Object.hasOwn(TRACKS, p.track) || !SIZES.some(s => s.id === p.size)) return null
  if (!int(p.from, 1, 30) || !int(p.to, 1, 30)) return null
  if (!Array.isArray(p.ends) || !Array.isArray(p.days) || p.ends.length > p.days.length) return null
  const total = pageOrder(p.from, p.to).length * LINES
  if (!p.ends.every((e, i) => int(e, (p.ends[i - 1] ?? 0) + 1, total))) return null
  if (p.ends.length < p.days.length && p.ends.at(-1) !== total) return null
  if (!p.days.every(d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d))) return null
  const t = p.today ?? {}
  return {
    track: p.track, from: p.from, to: p.to, size: p.size, ends: [...p.ends], days: [...p.days],
    today: {
      perfected: !!t.perfected, rabt: !!t.rabt, review: !!t.review,
      count: int(t.count, 0, TRACKS[p.track].reps) ? t.count : 0,
    },
    paused: p.paused === true,
  }
}

/** Everything saved, cleaned, or null. Version 1 held a single masaar. */
export function check(b) {
  if (!b || (b.v !== 1 && b.v !== 2)) return null
  const list = b.v === 1 ? [b] : b.plans
  if (!Array.isArray(list) || list.length < 1 || list.length > 2) return null
  const plans = list.map(checkPlan)
  if (plans.includes(null)) return null
  if (plans[1]) {
    const juz = plans.flatMap(juzOfPlan)
    if (plans[0].track === plans[1].track || new Set(juz).size !== juz.length) return null
  }
  const book = {
    v: 2, plans: [],
    weak: Array.isArray(b.weak) ? [...new Set(b.weak.filter(n => int(n, 1, 604)))].sort((x, y) => x - y) : [],
    backup: int(b.backup, 0, 1e6) ? b.backup : 0,
  }
  return plans.reduce(withPlan, book)
}

export const toFile = book => JSON.stringify({ kind: FILE_KIND, plan: book }, null, 1)

export function fromFile(text) {
  try {
    const f = JSON.parse(text)
    return f?.kind === FILE_KIND ? check(f.plan) : null
  } catch { return null }
}
