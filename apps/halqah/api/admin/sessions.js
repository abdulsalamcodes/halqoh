'use strict'

const { json, readJson, assertSameOrigin, query, toNodeHandler, HttpError } = require('../_lib/http')
const { requireAdmin } = require('../_lib/auth')
const { rest } = require('../_lib/supabase')
const { cleanSession, sessionId } = require('../_lib/validate')

// Admin-only access to the halqahs table, signed in through /api/admin/login.
//   GET    /api/admin/sessions          → every session, drafts included
//   POST   /api/admin/sessions          → create
//   PATCH  /api/admin/sessions?id=…     → update (all fields, or just status)
//   DELETE /api/admin/sessions?id=…     → delete
async function handler(req) {
  requireAdmin(req)
  assertSameOrigin(req)

  switch (req.method) {
    case 'GET': {
      const rows = await rest('halqahs?select=*&order=created_at.desc')
      return json(200, Array.isArray(rows) ? rows : [])
    }
    case 'POST': {
      const data = cleanSession(await readJson(req))
      const rows = await rest('halqahs', { method: 'POST', body: data, prefer: 'return=representation' })
      return json(201, Array.isArray(rows) ? rows[0] || null : rows)
    }
    case 'PATCH': {
      const id = sessionId(query(req).get('id'))
      const data = cleanSession(await readJson(req), { partial: true })
      const rows = await rest(`halqahs?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', body: data, prefer: 'return=representation',
      })
      if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(404, 'That session no longer exists.')
      return json(200, rows[0])
    }
    case 'DELETE': {
      const id = sessionId(query(req).get('id'))
      const rows = await rest(`halqahs?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE', prefer: 'return=representation',
      })
      if (!Array.isArray(rows) || rows.length === 0) throw new HttpError(404, 'That session no longer exists.')
      return json(200, { deleted: true })
    }
    default:
      throw new HttpError(405, 'Method not allowed.', { Allow: 'GET, POST, PATCH, DELETE' })
  }
}

module.exports = toNodeHandler(handler)
module.exports.handler = handler
