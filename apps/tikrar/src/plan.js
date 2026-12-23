// A person's plan: what is saved on the device, and how a day moves it on.
import { TRACKS, SIZES, LINES, pageOrder, allEnds, dayWork, dateKey } from './engine.js'

export const KEY = 'maqsid_tikrar'
const FILE_KIND = 'maqsid-tikrar'
const freshDay = () => ({ perfected: false, count: 0, rabt: false, review: false })

export function newPlan({ track, from, to, size }) {
  return { v: 1, track, from, to, size, ends: [], days: [], today: freshDay(), weak: [], backup: 0 }
}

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

/** Returns a clean plan, or null if this is not one we can trust. */
export function check(p) {
  if (!p || p.v !== 1 || !Object.hasOwn(TRACKS, p.track) || !SIZES.some(s => s.id === p.size)) return null
  if (!int(p.from, 1, 30) || !int(p.to, 1, 30)) return null
  if (!Array.isArray(p.ends) || !Array.isArray(p.days) || p.ends.length > p.days.length) return null
  const total = pageOrder(p.from, p.to).length * LINES
  if (!p.ends.every((e, i) => int(e, (p.ends[i - 1] ?? 0) + 1, total))) return null
  if (p.ends.length < p.days.length && p.ends.at(-1) !== total) return null
  if (!p.days.every(d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d))) return null
  const t = p.today ?? {}
  return {
    v: 1, track: p.track, from: p.from, to: p.to, size: p.size, ends: [...p.ends], days: [...p.days],
    today: {
      perfected: !!t.perfected, rabt: !!t.rabt, review: !!t.review,
      count: int(t.count, 0, TRACKS[p.track].reps) ? t.count : 0,
    },
    weak: Array.isArray(p.weak) ? [...new Set(p.weak.filter(n => int(n, 1, 604)))].sort((a, b) => a - b) : [],
    backup: int(p.backup, 0, 1e6) ? p.backup : 0,
  }
}

export const toFile = plan => JSON.stringify({ kind: FILE_KIND, plan }, null, 1)

export function fromFile(text) {
  try {
    const f = JSON.parse(text)
    return f?.kind === FILE_KIND ? check(f.plan) : null
  } catch { return null }
}
