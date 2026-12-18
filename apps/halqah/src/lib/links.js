// Shareable addresses and display text for teachers and sessions.
// Used by the app and by the build (vite.config.js) that writes one real
// page per teacher and per session, so every link opens with its own preview.

export const SITE_URL = 'https://halqah.zad.com.ng'

export const fold = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const HONORIFICS = new Set(['as-shaykh', 'as-shayk', 'ash-shaykh', 'shaykh', 'sheikh', 'shaikh', 'al', 'al-ustadh',
  'al-uztadh', 'al-ustadhul', 'ustadh', 'ustaadh', 'uztadh', 'ustadhul', 'fadil', 'ad', 'duktoor', 'dr', 'dr.',
  'prof', 'prof.', 'imaam', 'imam'])

/** "As-Shaykh Dr. Sharafuddeen …" → "Sharafuddeen …" */
export function plainName(name) {
  const words = String(name).trim().split(/\s+/)
  let i = 0
  while (i < words.length - 1 && HONORIFICS.has(fold(words[i]))) i++
  return words.slice(i).join(' ')
}

/** Two letters for an avatar: "Abu … Al-Mufty" → "AM" */
export function initials(name) {
  const words = plainName(name).split(/\s+/)
  const last = words.length > 1 ? words.at(-1).replace(/\(.*?\)/g, '').replace(/^(al|as|ad|an|ash|ar|at|az)-/i, '') : ''
  return (words[0][0] + (last[0] || '')).toUpperCase()
}

export function slugify(text, max = 60) {
  const s = fold(text).replace(/['’ʼ`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return s.slice(0, max).replace(/-+$/, '')
}

export const teacherSlug = (name) => slugify(plainName(name)) || 'teacher'
export const sessionSlug = (s) => [slugify(s.title, 50), String(s.id).slice(0, 6)].filter(Boolean).join('-')

export const teacherPath = (name) => `/teachers/${teacherSlug(name)}`
export const sessionPath = (s) => `/sessions/${sessionSlug(s)}`

/** Which share page an address points at, if any. */
export function parseSharePath(pathname) {
  const m = /^\/(teachers|sessions)\/([a-z0-9-]+)\/?$/.exec(pathname)
  return m ? { kind: m[1] === 'teachers' ? 'teacher' : 'session', slug: m[2] } : null
}

// ── Display text ──
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** [5] → "Every Friday", [1..5] → "Mon – Fri", [0,6] → "Sat & Sun", all → "Daily" */
export function dayPhrase(days = [], short = false) {
  const d = [...new Set(days)].sort((a, b) => a - b)
  if (!d.length) return ''
  if (d.length === 7) return 'Daily'
  if (d.length === 1) return short ? DAY3[d[0]] : `Every ${DAY[d[0]]}`
  if (d.length === 2 && d[0] === 0 && d[1] === 6) return 'Sat & Sun'
  const run = d.every((x, i) => i === 0 || x === d[i - 1] + 1)
  if (run && d.length > 2) return `${DAY3[d[0]]} – ${DAY3[d.at(-1)]}`
  return d.map(x => DAY3[x]).join(', ')
}

function clock(t) {
  const [h, m = 0] = String(t).split(':').map(Number)
  if (Number.isNaN(h)) return null
  return { text: `${h % 12 || 12}:${String(m).padStart(2, '0')}`, ampm: h < 12 ? 'AM' : 'PM' }
}

/** "19:00","20:30" → "7:00 – 8:30 PM" */
export function timeRange(start, end) {
  const a = start && clock(start)
  if (!a) return ''
  const b = end && clock(end)
  if (!b) return `${a.text} ${a.ampm}`
  return a.ampm === b.ampm ? `${a.text} – ${b.text} ${b.ampm}` : `${a.text} ${a.ampm} – ${b.text} ${b.ampm}`
}

export function modeLabel(mode) {
  const m = fold(mode)
  if (!m || m === 'online') return 'Online'
  if (m === 'offline') return 'In person'
  return 'Online & in person'
}

export const capital = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')

export function categoryName(cat) {
  if (!cat) return 'General'
  try { return JSON.parse(cat).name || 'General' } catch { return 'General' }
}

/** One line about a session, for link previews and share text. */
export function sessionLine(s) {
  const r = s.schedule?.recurring || {}
  return [dayPhrase(r.days), timeRange(r.start_time, r.end_time), modeLabel(s.schedule?.mode), capital(s.language)]
    .filter(Boolean).join(' · ')
}
