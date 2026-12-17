'use strict'

// Small helpers shared by the admin API functions. Each handler is written as
// `async (req) => ({ status, headers, body })` so it can run on Vercel, in the
// local dev server and in tests without any framework.

const MAX_BODY_BYTES = 32 * 1024

const BASE_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
}

class HttpError extends Error {
  constructor(status, message, headers) {
    super(message)
    this.status = status
    this.headers = headers || {}
  }
}

function json(status, body, headers) {
  return { status, headers: { ...BASE_HEADERS, ...(headers || {}) }, body: JSON.stringify(body) }
}

function header(req, name) {
  const value = req.headers[name.toLowerCase()]
  return Array.isArray(value) ? value[0] : value
}

function parseCookies(req) {
  const out = {}
  const raw = header(req, 'cookie')
  if (!raw) return out
  for (const part of raw.split(';')) {
    const i = part.indexOf('=')
    if (i < 1) continue
    const key = part.slice(0, i).trim()
    const val = part.slice(i + 1).trim()
    try { out[key] = decodeURIComponent(val) } catch { out[key] = val }
  }
  return out
}

function isHttps(req) {
  if (process.env.VERCEL) return true
  return header(req, 'x-forwarded-proto') === 'https'
}

function clientIp(req) {
  // On Vercel the platform sets x-forwarded-for, and its first entry is the
  // real client address. Elsewhere fall back to the socket address.
  const fwd = header(req, 'x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64)
  const real = header(req, 'x-real-ip')
  if (real) return real.trim().slice(0, 64)
  return (req.socket && req.socket.remoteAddress) || 'unknown'
}

/**
 * Blocks cross-site requests to the admin API. The session cookie is
 * SameSite=Strict already; on top of that, every state-changing request must
 * carry a custom header (which a cross-site form or image can't send, and which
 * a cross-site fetch can't send without a CORS preflight we never answer), and
 * its Origin, when present, must be this site.
 */
function assertSameOrigin(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return
  if (header(req, 'x-halqoh-admin') !== '1') {
    throw new HttpError(403, 'Request blocked.')
  }
  const origin = header(req, 'origin')
  const host = header(req, 'x-forwarded-host') || header(req, 'host')
  if (origin) {
    let originHost
    try { originHost = new URL(origin).host } catch { throw new HttpError(403, 'Request blocked.') }
    if (!host || originHost !== host) throw new HttpError(403, 'Request blocked.')
  }
}

async function readJson(req) {
  let pre
  // On Vercel, req.body is parsed on first access and throws on bad JSON.
  try { pre = req.body } catch { throw new HttpError(400, 'Invalid JSON.') }
  if (pre !== undefined && pre !== null && typeof pre === 'object' && !Buffer.isBuffer(pre)) {
    // Already parsed by the platform. Re-check its size and shape.
    if (Array.isArray(pre)) throw new HttpError(400, 'Invalid JSON.')
    if (JSON.stringify(pre).length > MAX_BODY_BYTES) throw new HttpError(413, 'Request too large.')
    return pre
  }
  let raw = ''
  if (typeof pre === 'string') raw = pre
  else if (Buffer.isBuffer(pre)) raw = pre.toString('utf8')
  else if (typeof req.on === 'function') {
    raw = await new Promise((resolve, reject) => {
      let size = 0
      const chunks = []
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > MAX_BODY_BYTES) {
          reject(new HttpError(413, 'Request too large.'))
          req.destroy && req.destroy()
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      req.on('error', reject)
    })
  }
  if (raw.length > MAX_BODY_BYTES) throw new HttpError(413, 'Request too large.')
  if (!raw) return {}
  const type = header(req, 'content-type') || ''
  if (!type.toLowerCase().startsWith('application/json')) throw new HttpError(415, 'Send JSON.')
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object')
    return parsed
  } catch {
    throw new HttpError(400, 'Invalid JSON.')
  }
}

function query(req) {
  const url = new URL(req.url || '/', 'http://localhost')
  return url.searchParams
}

/**
 * Wraps a handler for Vercel's Node runtime (`(req, res) => …`). The same
 * wrapped function is used by the local dev server.
 */
function toNodeHandler(handler) {
  return async function nodeHandler(req, res) {
    let result
    try {
      result = await handler(req)
    } catch (err) {
      if (err instanceof HttpError) {
        result = json(err.status, { error: err.message }, err.headers)
      } else {
        console.error('[admin-api]', err && err.stack ? err.stack : err)
        result = json(500, { error: 'Something went wrong. Try again.' })
      }
    }
    res.statusCode = result.status
    for (const [key, value] of Object.entries(result.headers || {})) res.setHeader(key, value)
    res.end(result.body === undefined ? '' : result.body)
  }
}

module.exports = {
  HttpError,
  json,
  header,
  parseCookies,
  isHttps,
  clientIp,
  assertSameOrigin,
  readJson,
  query,
  toNodeHandler,
  MAX_BODY_BYTES,
}
