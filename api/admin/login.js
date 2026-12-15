'use strict'

const { json, readJson, assertSameOrigin, toNodeHandler, HttpError } = require('../_lib/http')
const auth = require('../_lib/auth')

// POST /api/admin/login  { password }  → sets the signed, HttpOnly session cookie.
async function handler(req) {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.', { Allow: 'POST' })
  assertSameOrigin(req)
  auth.adminSecrets() // fail closed when the server isn't configured

  const ip = auth.addressOf(req)
  if (await auth.recentFailures(ip) >= auth.MAX_FAILURES) {
    throw new HttpError(429, 'Too many wrong passwords. Wait 15 minutes and try again.', {
      'Retry-After': String(Math.ceil(auth.FAILURE_WINDOW_MS / 1000)),
    })
  }

  const body = await readJson(req)
  if (!auth.checkPassword(body.password)) {
    await auth.recordFailure(ip)
    await auth.sleep(auth.FAILURE_DELAY_MS)
    throw new HttpError(401, 'Incorrect password. Try again.')
  }

  await auth.clearFailures(ip)
  return json(200, { authenticated: true }, { 'Set-Cookie': auth.sessionCookie(req, auth.createSessionToken()) })
}

module.exports = toNodeHandler(handler)
module.exports.handler = handler
