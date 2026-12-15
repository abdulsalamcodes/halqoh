'use strict'

const { json, toNodeHandler, HttpError } = require('../_lib/http')
const auth = require('../_lib/auth')

// GET /api/admin/me → whether this browser holds a valid admin session.
async function handler(req) {
  if (req.method !== 'GET') throw new HttpError(405, 'Method not allowed.', { Allow: 'GET' })
  let authenticated = false
  try { authenticated = auth.isAuthenticated(req) } catch (err) {
    if (!(err instanceof HttpError)) throw err
  }
  return json(200, { authenticated })
}

module.exports = toNodeHandler(handler)
module.exports.handler = handler
