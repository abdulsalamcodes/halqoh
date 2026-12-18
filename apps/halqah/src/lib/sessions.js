// Halqah's session list. It lives in data/sessions.json, in this repo:
// edit that file to add, change or remove a session.
//
// What is shown:
// - Only regular (weekly or daily) sessions. One-time sessions stay in the
//   file but are hidden.
// - Ramadan-only sessions appear only while the Islamic (Umm al-Qura)
//   calendar says it is Ramadan. A session is Ramadan-only when it has
//   "season": "ramadan", or when its title is a tafsir class, since those run
//   in Ramadan. Give a tafsir class "season": "all-year" to show it all year.
import saved from '../data/sessions.json'

const TAFSIR = /t[ae]f?s[ie]e?r|tesfseer|suratul|surah|qur['’ʼ]?a?n|hudan/i

export function isRamadan(date = new Date()) {
  try {
    const month = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' }).format(date)
    return parseInt(month, 10) === 9
  } catch {
    return false
  }
}

export function isRamadanOnly(s) {
  if (s.season === 'ramadan') return true
  if (s.season === 'all-year') return false
  return TAFSIR.test(s.title || '')
}

export function isRegular(s) {
  const sched = s.schedule || {}
  return sched.type !== 'one-time' && (sched.recurring?.days || []).length > 0
}

export function visibleSessions(list, date = new Date()) {
  const ramadan = isRamadan(date)
  return list
    .filter(s => s.status === 'published' && isRegular(s))
    .filter(s => ramadan || !isRamadanOnly(s))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
}

/** The sessions to show today, newest first. */
export const sessions = visibleSessions(saved.sessions)

/** Every regular session, Ramadan-only ones included, newest first. Used to open shared links. */
export const regularSessions = saved.sessions
  .filter(s => s.status === 'published' && isRegular(s))
  .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
