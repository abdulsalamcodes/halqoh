'use strict'

const { HttpError } = require('./http')

// Checks every field the admin form can send before it reaches the database.
// Only these fields can be written; anything else in the request is refused.

const STATUSES = ['draft', 'published']
const TIME = /^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/

const LIMITS = {
  title: 200,
  lecturer: 200,
  subcategory: 200,
  summary: 5000,
  language: 40,
  categoryName: 100,
  platform: 100,
  link: 2048,
  mode: 40,
}

function bad(message) {
  return new HttpError(400, message)
}

function text(value, field, max, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) throw bad(`${field} is required.`)
    return ''
  }
  if (typeof value !== 'string') throw bad(`${field} must be text.`)
  // Drop control characters other than line breaks and tabs.
  const clean = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
  if (required && !clean) throw bad(`${field} is required.`)
  if (clean.length > max) throw bad(`${field} is too long (${max} characters at most).`)
  return clean
}

/** Only web links (http or https) are accepted as join links. */
function safeLink(value) {
  const link = text(value, 'Join link', LIMITS.link)
  if (!link) return ''
  // A link typed without a scheme ("zoom.us/j/123") is taken as https.
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(link) ? link : 'https://' + link.replace(/^\/+/, '')
  let url
  try { url = new URL(withScheme) } catch { throw bad('Join link must be a full web address starting with https://') }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw bad('Join link must be a web address starting with https://')
  }
  if (url.username || url.password) throw bad('Join link must not contain a username or password.')
  return url.href
}

function category(value) {
  // Stored as a JSON string like {"name":"Quran Studies"}, as before.
  if (typeof value !== 'string') throw bad('Category must be text.')
  let parsed
  try { parsed = JSON.parse(value) } catch { throw bad('Category is not valid.') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw bad('Category is not valid.')
  const name = text(parsed.name, 'Category', LIMITS.categoryName, { required: true })
  return JSON.stringify({ name })
}

function language(value) {
  const lang = text(value, 'Language', LIMITS.language)
  if (lang && !/^[\p{L} -]+$/u.test(lang)) throw bad('Language is not valid.')
  return lang
}

function schedule(value) {
  if (value === null || value === undefined) return null
  if (typeof value !== 'object' || Array.isArray(value)) throw bad('Schedule is not valid.')
  const allowed = ['mode', 'recurring', 'onlineLinks']
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) throw bad('Schedule is not valid.')
  }
  const out = {}
  if (value.mode !== undefined) {
    const mode = text(value.mode, 'Mode', LIMITS.mode)
    if (mode && !/^[\p{L} -]+$/u.test(mode)) throw bad('Mode is not valid.')
    out.mode = mode
  }
  const rec = value.recurring || {}
  if (typeof rec !== 'object' || Array.isArray(rec)) throw bad('Schedule is not valid.')
  const days = rec.days === undefined ? [] : rec.days
  if (!Array.isArray(days) || days.length > 7 ||
      !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
    throw bad('Days are not valid.')
  }
  const startTime = rec.start_time || ''
  const endTime = rec.end_time || ''
  if (startTime && (typeof startTime !== 'string' || !TIME.test(startTime))) throw bad('Start time is not valid.')
  if (endTime && (typeof endTime !== 'string' || !TIME.test(endTime))) throw bad('End time is not valid.')
  out.recurring = { days: [...new Set(days)].sort((a, b) => a - b), start_time: startTime, end_time: endTime }

  if (value.onlineLinks !== undefined) {
    if (!Array.isArray(value.onlineLinks) || value.onlineLinks.length > 5) throw bad('Links are not valid.')
    out.onlineLinks = value.onlineLinks.map((entry) => {
      if (!entry || typeof entry !== 'object') throw bad('Links are not valid.')
      return {
        platform: text(entry.platform, 'Platform', LIMITS.platform),
        link: safeLink(entry.link),
      }
    }).filter((entry) => entry.link)
    if (!out.onlineLinks.length) delete out.onlineLinks
  }
  return out
}

const FIELDS = {
  title: (v) => text(v, 'Title', LIMITS.title, { required: true }),
  lecturer: (v) => text(v, 'Lecturer', LIMITS.lecturer),
  status: (v) => {
    if (!STATUSES.includes(v)) throw bad('Status must be draft or published.')
    return v
  },
  category,
  subcategory: (v) => text(v, 'Topic', LIMITS.subcategory),
  language,
  summary: (v) => text(v, 'Description', LIMITS.summary),
  schedule,
}

/**
 * Returns a clean copy of the session fields. With `partial`, only the fields
 * present are checked (for status toggles); otherwise a title is required.
 */
function cleanSession(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad('Nothing to save.')
  const out = {}
  for (const key of Object.keys(input)) {
    if (!Object.prototype.hasOwnProperty.call(FIELDS, key)) throw bad(`Unknown field: ${String(key).slice(0, 40)}`)
  }
  for (const [key, check] of Object.entries(FIELDS)) {
    if (input[key] === undefined) {
      if (!partial && key === 'title') throw bad('Title is required.')
      continue
    }
    out[key] = check(input[key])
  }
  if (!Object.keys(out).length) throw bad('Nothing to save.')
  return out
}

/** Session ids are numbers or UUIDs; anything else is refused. */
function sessionId(value) {
  const id = String(value || '')
  if (/^\d{1,18}$/.test(id) || /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(id)) {
    return id
  }
  throw bad('Session id is not valid.')
}

module.exports = { cleanSession, sessionId, safeLink, LIMITS }
