'use strict'

const crypto = require('node:crypto')
const { HttpError, parseCookies, isHttps, clientIp } = require('./http')
const { rest } = require('./supabase')

const SESSION_TTL_SECONDS = 8 * 60 * 60 // signed sessions last 8 hours at most
const MIN_PASSWORD_LENGTH = 12
const MIN_SECRET_LENGTH = 32

const MAX_FAILURES = 5                  // failed sign-ins allowed per address…
const FAILURE_WINDOW_MS = 15 * 60 * 1000 // …in this window
const FAILURE_DELAY_MS = 600            // slows down every wrong guess

const COOKIE_SECURE = '__Host-halqoh_admin'
const COOKIE_PLAIN = 'halqoh_admin' // local http dev only

function sha256(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest()
}

function adminSecrets() {
  const password = process.env.ADMIN_PASSWORD || ''
  const secret = process.env.ADMIN_SESSION_SECRET || ''
  if (password.length < MIN_PASSWORD_LENGTH || secret.length < MIN_SECRET_LENGTH) {
    console.error(
      `[admin-api] ADMIN_PASSWORD (at least ${MIN_PASSWORD_LENGTH} characters) and ` +
      `ADMIN_SESSION_SECRET (at least ${MIN_SECRET_LENGTH} characters) must be set on the server.`
    )
    // Fail closed: no default password, no sign-in until it is configured.
    throw new HttpError(503, 'Admin sign-in is not set up on the server yet.')
  }
  return { password, secret }
}

// The signing key depends on the password too, so changing ADMIN_PASSWORD
// (or ADMIN_SESSION_SECRET) signs every admin out at once.
function signingKey() {
  const { password, secret } = adminSecrets()
  return crypto.createHmac('sha256', secret).update('halqoh-admin-session:').update(sha256(password)).digest()
}

function checkPassword(input) {
  const { password } = adminSecrets()
  if (typeof input !== 'string' || input.length === 0 || input.length > 1024) return false
  return crypto.timingSafeEqual(sha256(input), sha256(password))
}

function b64url(buf) {
  return Buffer.from(buf).toString('base64url')
}

function createSessionToken(now = Date.now()) {
  const exp = Math.floor(now / 1000) + SESSION_TTL_SECONDS
  const nonce = b64url(crypto.randomBytes(16))
  const payload = `v1.${exp}.${nonce}`
  const sig = b64url(crypto.createHmac('sha256', signingKey()).update(payload).digest())
  return `${payload}.${sig}`
}

function verifySessionToken(token, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 256) return false
  const parts = token.split('.')
  if (parts.length !== 4 || parts[0] !== 'v1') return false
  const [v, expStr, nonce, sig] = parts
  if (!/^\d{1,12}$/.test(expStr) || !/^[A-Za-z0-9_-]{16,64}$/.test(nonce)) return false
  const expected = crypto.createHmac('sha256', signingKey()).update(`${v}.${expStr}.${nonce}`).digest()
  let given
  try { given = Buffer.from(sig, 'base64url') } catch { return false }
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return false
  return Number(expStr) > Math.floor(now / 1000)
}

function cookieName(req) {
  return isHttps(req) ? COOKIE_SECURE : COOKIE_PLAIN
}

function sessionCookie(req, token) {
  const secure = isHttps(req)
  // No Max-Age: the cookie goes when the browser closes, like the old
  // sessionStorage sign-in. The token inside also expires after 8 hours.
  return `${cookieName(req)}=${token}; Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`
}

function clearCookie(req) {
  const secure = isHttps(req)
  return `${cookieName(req)}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`
}

function isAuthenticated(req) {
  const cookies = parseCookies(req)
  const token = cookies[cookieName(req)]
  return !!token && verifySessionToken(token)
}

function requireAdmin(req) {
  if (!isAuthenticated(req)) throw new HttpError(401, 'Please sign in again.')
}

// ── Sign-in rate limiting ───────────────────────────────────────────────────
// Failed attempts are recorded in the admin_login_attempts table (see
// supabase/migrations), which only the service role can read or write, so the
// limit holds across every serverless instance. If that table isn't there
// yet, a per-instance memory limit still applies.

const memoryFailures = new Map()

function addressOf(req) {
  const ip = clientIp(req)
  return /^[0-9A-Fa-f:.]{2,64}$/.test(ip) ? ip : 'unknown'
}

function memoryRecent(ip, now) {
  const list = (memoryFailures.get(ip) || []).filter((t) => now - t < FAILURE_WINDOW_MS)
  memoryFailures.set(ip, list)
  return list
}

async function recentFailures(ip, now = Date.now()) {
  const since = new Date(now - FAILURE_WINDOW_MS).toISOString()
  try {
    const rows = await rest(
      `admin_login_attempts?select=id&ip=eq.${encodeURIComponent(ip)}` +
      `&attempted_at=gte.${encodeURIComponent(since)}&limit=${MAX_FAILURES + 1}`
    )
    return Math.max(Array.isArray(rows) ? rows.length : 0, memoryRecent(ip, now).length)
  } catch (err) {
    if (err instanceof HttpError && err.status === 503) throw err
    return memoryRecent(ip, now).length
  }
}

async function recordFailure(ip, now = Date.now()) {
  memoryRecent(ip, now).push(now)
  try {
    await rest('admin_login_attempts', { method: 'POST', body: { ip }, prefer: 'return=minimal' })
    // Housekeeping: drop attempts older than a day.
    const old = new Date(now - 24 * 60 * 60 * 1000).toISOString()
    await rest(`admin_login_attempts?attempted_at=lt.${encodeURIComponent(old)}`, { method: 'DELETE', prefer: 'return=minimal' })
  } catch { /* the memory record above still counts */ }
}

async function clearFailures(ip) {
  memoryFailures.delete(ip)
  try {
    await rest(`admin_login_attempts?ip=eq.${encodeURIComponent(ip)}`, { method: 'DELETE', prefer: 'return=minimal' })
  } catch { /* ignore */ }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

module.exports = {
  SESSION_TTL_SECONDS,
  MAX_FAILURES,
  FAILURE_WINDOW_MS,
  FAILURE_DELAY_MS,
  adminSecrets,
  checkPassword,
  createSessionToken,
  verifySessionToken,
  sessionCookie,
  clearCookie,
  isAuthenticated,
  requireAdmin,
  addressOf,
  recentFailures,
  recordFailure,
  clearFailures,
  sleep,
  _memoryFailures: memoryFailures,
}
