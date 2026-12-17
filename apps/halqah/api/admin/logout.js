'use strict'

const { json, assertSameOrigin, toNodeHandler, HttpError } = require('../_lib/http')
const auth = require('../_lib/auth')

// POST /api/admin/logout → clears the session cookie.
async function handler(req) {
  if (req.method !== 'POST') throw new HttpError(405, 'Method not allowed.', { Allow: 'POST' })
  assertSameOrigin(req)
  return json(200, { authenticated: false }, { 'Set-Cookie': auth.clearCookie(req) })
}

module.exports = toNodeHandler(handler)
module.exports.handler = handler
