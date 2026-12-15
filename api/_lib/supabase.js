'use strict'

const { HttpError } = require('./http')

// Server-side Supabase access with the service role key. This file only runs
// in Vercel functions (or the local dev server); the key never reaches the
// browser. It must be set as SUPABASE_SERVICE_ROLE_KEY, without a VITE_ prefix.

function config() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '')
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  if (!url || !key) {
    console.error('[admin-api] SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set on the server.')
    throw new HttpError(503, 'Admin is not set up on the server yet.')
  }
  if (!/^https?:\/\//.test(url)) throw new HttpError(503, 'Admin is not set up on the server yet.')
  return { url, key }
}

function headers(key, extra) {
  const h = { apikey: key, Accept: 'application/json', ...(extra || {}) }
  // Legacy service_role keys are JWTs and go in Authorization too. The newer
  // sb_secret_ keys are not JWTs and only go in the apikey header.
  if (key.startsWith('eyJ')) h.Authorization = 'Bearer ' + key
  return h
}

/**
 * Calls the Supabase REST API. `path` is everything after /rest/v1/, already
 * encoded by the caller. Returns parsed JSON (or null for empty bodies).
 */
async function rest(path, { method = 'GET', body, prefer } = {}) {
  const { url, key } = config()
  const extra = {}
  if (body !== undefined) extra['Content-Type'] = 'application/json'
  if (prefer) extra.Prefer = prefer
  let res
  try {
    res = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: headers(key, extra),
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (err) {
    console.error('[admin-api] Supabase request failed:', err && err.message)
    throw new HttpError(502, 'Could not reach the database. Try again.')
  }
  const text = await res.text()
  if (!res.ok) {
    // Keep database error details in the server log, not in the response.
    console.error(`[admin-api] Supabase ${method} ${path.split('?')[0]} → ${res.status}: ${text.slice(0, 500)}`)
    const err = new HttpError(502, 'The database refused the request.')
    err.upstreamStatus = res.status
    throw err
  }
  if (!text) return null
  try { return JSON.parse(text) } catch { return null }
}

module.exports = { rest, config }
