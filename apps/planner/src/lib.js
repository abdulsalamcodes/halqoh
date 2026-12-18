import { appUrl } from '@maqsid/shared/apps.js'
// Planner logic: dates, schedule maths, storage and export helpers.
// Kept free of UI so the planner can move into its own app later.

export const QURAN_PAGES = 604
const DAY_MS = 86400000

// ── Dates (local, keyed as YYYY-MM-DD) ────────────────────────
export function key(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseKey(k) {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d, n) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

/** Whole days from a to b (b − a). */
export function diffDays(a, b) {
  const ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())
  const ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())
  return Math.round((ub - ua) / DAY_MS)
}

export function fmtDate(k, opts = { day: 'numeric', month: 'short' }) {
  return parseKey(k).toLocaleDateString(undefined, opts)
}

/** Next (or current) Ramadan from the Umm al-Qura calendar, with a fallback. */
export function findRamadan(today = new Date()) {
  const fallback = { start: '2027-02-08', days: 30, year: 1448 }
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric', month: 'numeric', year: 'numeric',
    })
    if (!fmt.resolvedOptions().calendar.startsWith('islamic')) return fallback
    const parts = d => {
      const p = fmt.formatToParts(d)
      const get = t => parseInt(p.find(x => x.type === t)?.value, 10)
      return { m: get('month'), d: get('day'), y: get('year') }
    }

    let d = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    let p = parts(d)
    if (p.m === 9) {
      d = addDays(d, -(p.d - 1))
    } else {
      let found = false
      for (let i = 0; i < 400; i++) {
        d = addDays(d, 1)
        p = parts(d)
        if (p.m === 9 && p.d === 1) { found = true; break }
      }
      if (!found) return fallback
    }
    const days = parts(addDays(d, 29)).m === 10 ? 29 : 30
    return { start: key(d), days, year: parts(d).y }
  } catch {
    return fallback
  }
}

// ── Goal kinds ────────────────────────────────────────────────
export const KINDS = {
  quran:    { label: 'Quran',    unit: 'pages', color: '#2E6A55' },
  book:     { label: 'Book',     unit: 'pages', color: '#2E6A55' },
  tafsir:   { label: 'Tafsir',   unit: 'pages', color: '#2E6A55' },
  memorize: { label: 'Memorize', unit: 'ayat',  color: '#2E6A55' },
  habit:    { label: 'Habit',    unit: '',      color: '#2E6A55' },
}

export const HABIT_PRESETS = [
  { title: 'Tahajjud', perDay: 1 },
  { title: 'Adhkaar', perDay: 1, link: appUrl('adhkaar') },
  { title: 'Duha', perDay: 1 },
  { title: 'Sadaqah', perDay: 1 },
  { title: 'Istighfar', perDay: 100 },
  { title: 'Salawat', perDay: 100 },
]

export const isAmount = g => g.kind !== 'habit'

export function goalTitle(g) {
  if (g.kind === 'quran') return g.times > 1 ? `Quran ×${g.times}` : 'Quran'
  return g.title || KINDS[g.kind].label
}

// ── Schedule maths ────────────────────────────────────────────
export function dayIndex(plan, k) {
  return diffDays(parseKey(plan.start), parseKey(k))
}

export const endKey = plan => key(addDays(parseKey(plan.start), plan.days - 1))

export function baseDaily(g, days) {
  return isAmount(g) ? Math.ceil(g.total / days) : g.perDay
}

function sumLog(entries = {}, filter) {
  let s = 0
  for (const k in entries) if (!filter || filter(k)) s += entries[k] || 0
  return s
}

export function doneTotal(plan, g) {
  return Math.min(g.total, sumLog(plan.log[g.id]))
}

/**
 * Today's portion. The daily amount adapts: whatever is left is spread
 * over the days left, so a missed day never turns into a wall to climb.
 */
export function todayPlan(plan, g, k) {
  const idx = Math.max(0, dayIndex(plan, k))
  const entries = plan.log[g.id] || {}
  const todayDone = entries[k] || 0

  if (!isAmount(g)) {
    return { target: g.perDay, todayDone, met: todayDone >= g.perDay }
  }
  const before = Math.min(g.total, sumLog(entries, d => d < k))
  const remaining = g.total - before
  const daysLeft = Math.max(1, plan.days - idx)
  const target = remaining > 0 ? Math.ceil(remaining / daysLeft) : 0
  return {
    target,
    todayDone,
    before,
    from: before + 1,
    to: Math.min(g.total, before + target),
    met: target === 0 || todayDone >= target,
    finished: remaining <= 0,
  }
}

export function juzOf(page) {
  return page < 22 ? 1 : Math.min(30, Math.floor((page - 2) / 20) + 1)
}

/** Human text for a range of a goal, e.g. "Pages 41–60" or "Ayat 1–10". */
export function rangeText(g, from, to) {
  if (g.kind === 'quran') {
    const pf = ((from - 1) % QURAN_PAGES) + 1
    const pt = ((to - 1) % QURAN_PAGES) + 1
    return from === to ? `Page ${pf}` : `Pages ${pf}–${pt}`
  }
  const unit = g.unit.charAt(0).toUpperCase() + g.unit.slice(1)
  return from === to ? `${unit.replace(/s$/, '')} ${from}` : `${unit} ${from}–${to}`
}

export function quranDetail(from, to) {
  const pf = ((from - 1) % QURAN_PAGES) + 1
  const pt = ((to - 1) % QURAN_PAGES) + 1
  const jf = juzOf(pf), jt = juzOf(pt)
  const khatm = Math.ceil(to / QURAN_PAGES)
  const juz = jf === jt ? `Juz ${jf}` : `Juz ${jf}–${jt}`
  return { juz, khatm }
}

/** Planned portion for day i on the original (even) schedule. */
export function plannedRange(g, days, i) {
  const base = baseDaily(g, days)
  const from = base * i + 1
  if (from > g.total) return null
  return { from, to: Math.min(g.total, base * (i + 1)) }
}

/** Share of goals met on a given day (0–1). Showing up counts. */
export function dayScore(plan, k) {
  if (!plan.goals.length) return 0
  let met = 0
  for (const g of plan.goals) {
    const v = plan.log[g.id]?.[k] || 0
    if (isAmount(g)) {
      const before = sumLog(plan.log[g.id], d => d < k)
      if (v > 0 || before >= g.total) met++
    } else if (v >= g.perDay) met++
  }
  return met / plan.goals.length
}

/** Consecutive fully-completed days ending today (or yesterday). */
export function streak(plan, todayK) {
  const start = parseKey(plan.start)
  let d = parseKey(todayK)
  if (dayScore(plan, todayK) < 1) d = addDays(d, -1)
  let n = 0
  while (diffDays(start, d) >= 0 && dayScore(plan, key(d)) === 1) {
    n++
    d = addDays(d, -1)
  }
  return n
}

export function overallProgress(plan, todayK) {
  if (!plan.goals.length) return 0
  const idx = Math.min(plan.days, Math.max(0, dayIndex(plan, todayK) + 1))
  let sum = 0
  for (const g of plan.goals) {
    if (isAmount(g)) sum += doneTotal(plan, g) / g.total
    else {
      let daysMet = 0
      for (let i = 0; i < idx; i++) {
        const k = key(addDays(parseKey(plan.start), i))
        if ((plan.log[g.id]?.[k] || 0) >= g.perDay) daysMet++
      }
      sum += daysMet / plan.days
    }
  }
  return sum / plan.goals.length
}

// ── Storage & sharing ─────────────────────────────────────────
const STORE_KEY = 'halqah_planner_v1'

export function loadPlan() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) } catch { return null }
}

export function savePlan(plan) {
  try {
    if (plan) localStorage.setItem(STORE_KEY, JSON.stringify(plan))
    else localStorage.removeItem(STORE_KEY)
  } catch {}
}

export function encodePlan(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj))
  let s = ''
  bytes.forEach(b => { s += String.fromCharCode(b) })
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodePlan(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64)
  const bytes = Uint8Array.from(bin, c => c.charCodeAt(0))
  const obj = JSON.parse(new TextDecoder().decode(bytes))
  if (!obj || !Array.isArray(obj.goals) || !obj.start || !obj.days) throw new Error('Invalid plan')
  obj.log ||= {}
  return obj
}

export function portionLine(g, days, i) {
  if (!isAmount(g)) return `${goalTitle(g)}${g.perDay > 1 ? ` ×${g.perDay}` : ''}`
  const r = plannedRange(g, days, i)
  if (!r) return `${goalTitle(g)}: complete`
  let line = `${goalTitle(g)}: ${rangeText(g, r.from, r.to)}`
  if (g.kind === 'quran') line += ` (${quranDetail(r.from, r.to).juz})`
  return line
}

export function shareText(plan, url) {
  const lines = plan.goals.map(g => {
    if (!isAmount(g)) return `• ${goalTitle(g)}${g.perDay > 1 ? ` ×${g.perDay}` : ''} daily`
    return `• ${goalTitle(g)}: ${baseDaily(g, plan.days)} ${g.unit} a day`
  })
  return [
    `${plan.name} · ${plan.days} days`,
    ...lines,
    '',
    '“The most beloved deeds to Allah are the most consistent, even if small.”',
    url,
  ].join('\n')
}

// ── Calendar (.ics) ───────────────────────────────────────────
function icsEscape(s) {
  return s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
}

function icsLocal(d) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`
}

export function buildICS(plan, time = '05:30') {
  const [hh, mm] = time.split(':').map(Number)
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const out = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Halqah//Planner//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${icsEscape(plan.name)}`,
  ]
  for (let i = 0; i < plan.days; i++) {
    const start = addDays(parseKey(plan.start), i)
    start.setHours(hh, mm, 0, 0)
    const end = new Date(start.getTime() + 15 * 60000)
    const desc = plan.goals.map(g => portionLine(g, plan.days, i)).join('\n')
    out.push(
      'BEGIN:VEVENT',
      `UID:${plan.id}-${i}@halqah`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsLocal(start)}`,
      `DTEND:${icsLocal(end)}`,
      `SUMMARY:${icsEscape(`Day ${i + 1} · ${plan.name}`)}`,
      `DESCRIPTION:${icsEscape(desc)}`,
      'BEGIN:VALARM',
      'TRIGGER:PT0M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsEscape(`Day ${i + 1} · ${plan.name}`)}`,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  out.push('END:VCALENDAR')
  return out.join('\r\n')
}

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}
