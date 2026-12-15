'use strict'

// Tests for the admin API, against a fake Supabase REST server.
// Run with: npm test

const test = require('node:test')
const assert = require('node:assert/strict')
const http = require('node:http')

const PASSWORD = 'correct horse battery staple'
let supa
let rows
let attempts
let requests

function startFakeSupabase() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let body = ''
      req.on('data', (c) => { body += c })
      req.on('end', () => {
        requests.push({ method: req.method, url: req.url, headers: req.headers, body })
        const url = new URL(req.url, 'http://x')
        const send = (status, data) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(data === undefined ? '' : JSON.stringify(data))
        }
        if (req.headers.apikey !== 'service-key-for-tests') return send(401, { message: 'bad key' })
        if (url.pathname === '/rest/v1/admin_login_attempts') {
          const ip = (url.searchParams.get('ip') || '').replace(/^eq\./, '')
          if (req.method === 'GET') return send(200, attempts.filter((a) => a.ip === ip).map((a, i) => ({ id: i })))
          if (req.method === 'POST') { attempts.push(JSON.parse(body)); return send(201) }
          if (req.method === 'DELETE') { if (ip) attempts = attempts.filter((a) => a.ip !== ip); return send(204) }
        }
        if (url.pathname === '/rest/v1/halqahs') {
          const id = (url.searchParams.get('id') || '').replace(/^eq\./, '')
          if (req.method === 'GET') return send(200, rows)
          if (req.method === 'POST') {
            const row = { id: String(rows.length + 1), ...JSON.parse(body) }
            rows.push(row)
            return send(201, [row])
          }
          if (req.method === 'PATCH') {
            const row = rows.find((r) => r.id === id)
            if (!row) return send(200, [])
            Object.assign(row, JSON.parse(body))
            return send(200, [row])
          }
          if (req.method === 'DELETE') {
            const before = rows.length
            const gone = rows.filter((r) => r.id === id)
            rows = rows.filter((r) => r.id !== id)
            return send(200, before === rows.length ? [] : gone)
          }
        }
        send(404, { message: 'not found' })
      })
    })
    server.listen(0, '127.0.0.1', () => resolve(server))
  })
}

function setEnv() {
  process.env.SUPABASE_URL = `http://127.0.0.1:${supa.address().port}`
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key-for-tests'
  process.env.ADMIN_PASSWORD = PASSWORD
  process.env.ADMIN_SESSION_SECRET = 'x'.repeat(48)
  delete process.env.VERCEL
}

const login = require('../api/admin/login.js').handler
const logout = require('../api/admin/logout.js').handler
const me = require('../api/admin/me.js').handler
const sessions = require('../api/admin/sessions.js').handler
const auth = require('../api/_lib/auth.js')
auth.sleep = async () => {} // no delays in tests

let ipCounter = 1
function req(method, url, { body, cookie, headers = {}, ip } = {}) {
  return {
    method,
    url,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      host: 'halqoh.test',
      'x-forwarded-for': ip || `10.0.0.${ipCounter}`,
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(method !== 'GET' ? { 'x-halqoh-admin': '1', origin: 'http://halqoh.test' } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
  }
}

async function call(handler, r) {
  try {
    const res = await handler(r)
    return { status: res.status, headers: res.headers, data: res.body ? JSON.parse(res.body) : null }
  } catch (err) {
    if (err.status) return { status: err.status, headers: err.headers, data: { error: err.message } }
    throw err
  }
}

async function signIn() {
  const res = await call(login, req('POST', '/api/admin/login', { body: { password: PASSWORD } }))
  assert.equal(res.status, 200)
  return res.headers['Set-Cookie'].split(';')[0]
}

test.before(async () => {
  requests = []
  supa = await startFakeSupabase()
})
test.after(() => supa.close())
test.beforeEach(() => {
  setEnv()
  rows = [
    { id: '1', title: 'Published', status: 'published' },
    { id: '2', title: 'Draft', status: 'draft' },
  ]
  attempts = []
  requests = []
  auth._memoryFailures.clear()
  ipCounter++
})

test('sign-in is refused while the password is not configured (no default password)', async () => {
  delete process.env.ADMIN_PASSWORD
  for (const password of ['admin', '', 'anything']) {
    const res = await call(login, req('POST', '/api/admin/login', { body: { password } }))
    assert.equal(res.status, 503)
  }
})

test('a short admin password is refused on the server', async () => {
  process.env.ADMIN_PASSWORD = 'admin'
  const res = await call(login, req('POST', '/api/admin/login', { body: { password: 'admin' } }))
  assert.equal(res.status, 503)
})

test('wrong password is rejected, right password sets an HttpOnly, SameSite=Strict cookie', async () => {
  const wrong = await call(login, req('POST', '/api/admin/login', { body: { password: 'nope' } }))
  assert.equal(wrong.status, 401)
  assert.equal(wrong.headers?.['Set-Cookie'], undefined)

  const res = await call(login, req('POST', '/api/admin/login', { body: { password: PASSWORD } }))
  assert.equal(res.status, 200)
  const cookie = res.headers['Set-Cookie']
  assert.match(cookie, /HttpOnly/)
  assert.match(cookie, /SameSite=Strict/)
  assert.ok(!cookie.includes(PASSWORD))
})

test('on HTTPS (Vercel) the cookie is Secure and __Host- prefixed', async () => {
  process.env.VERCEL = '1'
  const res = await call(login, req('POST', '/api/admin/login', { body: { password: PASSWORD } }))
  assert.match(res.headers['Set-Cookie'], /^__Host-halqoh_admin=.*; Secure$/)
})

test('five wrong passwords lock that address out, even for the right password', async () => {
  for (let i = 0; i < 5; i++) {
    const res = await call(login, req('POST', '/api/admin/login', { body: { password: 'guess' + i }, ip: '10.9.9.9' }))
    assert.equal(res.status, 401)
  }
  assert.equal(attempts.length, 5)
  const locked = await call(login, req('POST', '/api/admin/login', { body: { password: PASSWORD }, ip: '10.9.9.9' }))
  assert.equal(locked.status, 429)
  const other = await call(login, req('POST', '/api/admin/login', { body: { password: PASSWORD }, ip: '10.9.9.10' }))
  assert.equal(other.status, 200)
})

test('rate limit still applies in memory if the attempts table is missing', async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key-for-tests'
  const realFetch = global.fetch
  global.fetch = async (url, opts) => {
    if (String(url).includes('admin_login_attempts')) return new Response('{"message":"relation does not exist"}', { status: 404 })
    return realFetch(url, opts)
  }
  try {
    for (let i = 0; i < 5; i++) {
      await call(login, req('POST', '/api/admin/login', { body: { password: 'x' }, ip: '10.8.8.8' }))
    }
    const res = await call(login, req('POST', '/api/admin/login', { body: { password: PASSWORD }, ip: '10.8.8.8' }))
    assert.equal(res.status, 429)
  } finally {
    global.fetch = realFetch
  }
})

test('admin API refuses requests without a valid session', async () => {
  assert.equal((await call(sessions, req('GET', '/api/admin/sessions'))).status, 401)
  assert.equal((await call(sessions, req('DELETE', '/api/admin/sessions?id=1'))).status, 401)
  const forged = 'halqoh_admin=v1.99999999999.AAAAAAAAAAAAAAAAAAAAAA.forgedsignature'
  assert.equal((await call(sessions, req('GET', '/api/admin/sessions', { cookie: forged }))).status, 401)
  assert.equal(rows.length, 2)
})

test('expired or tampered sessions are rejected; changing the password signs everyone out', async () => {
  const cookie = await signIn()
  const token = cookie.split('=')[1]
  assert.equal(auth.verifySessionToken(token), true)
  assert.equal(auth.verifySessionToken(token, Date.now() + (auth.SESSION_TTL_SECONDS + 1) * 1000), false)
  const parts = token.split('.')
  parts[1] = String(Number(parts[1]) + 100000)
  assert.equal(auth.verifySessionToken(parts.join('.')), false)
  process.env.ADMIN_PASSWORD = PASSWORD + ' changed'
  assert.equal(auth.verifySessionToken(token), false)
})

test('signed-in admin can list (drafts included), create, edit, toggle and delete', async () => {
  const cookie = await signIn()
  assert.equal((await call(me, req('GET', '/api/admin/me', { cookie }))).data.authenticated, true)

  const list = await call(sessions, req('GET', '/api/admin/sessions', { cookie }))
  assert.equal(list.status, 200)
  assert.equal(list.data.length, 2)

  const payload = {
    title: '  Tafsir  ', lecturer: 'Sheikh A', status: 'draft',
    category: JSON.stringify({ name: 'Quran Studies' }), subcategory: '', language: 'english', summary: 'x',
    schedule: { mode: 'Online', recurring: { days: [3, 1], start_time: '20:00', end_time: '21:00' },
      onlineLinks: [{ platform: 'Zoom', link: 'zoom.us/j/123' }] },
  }
  const created = await call(sessions, req('POST', '/api/admin/sessions', { cookie, body: payload }))
  assert.equal(created.status, 201)
  assert.equal(created.data.title, 'Tafsir')
  assert.deepEqual(created.data.schedule.recurring.days, [1, 3])
  assert.equal(created.data.schedule.onlineLinks[0].link, 'https://zoom.us/j/123')

  const edited = await call(sessions, req('PATCH', `/api/admin/sessions?id=${created.data.id}`, { cookie, body: { ...payload, title: 'New title' } }))
  assert.equal(edited.status, 200)
  assert.equal(edited.data.title, 'New title')

  const toggled = await call(sessions, req('PATCH', '/api/admin/sessions?id=2', { cookie, body: { status: 'published' } }))
  assert.equal(toggled.status, 200)
  assert.equal(rows.find((r) => r.id === '2').status, 'published')

  const del = await call(sessions, req('DELETE', `/api/admin/sessions?id=${created.data.id}`, { cookie }))
  assert.equal(del.status, 200)
  assert.equal(rows.length, 2)

  const missing = await call(sessions, req('DELETE', '/api/admin/sessions?id=999', { cookie }))
  assert.equal(missing.status, 404)

  // Service key goes only to Supabase, from the server.
  assert.ok(requests.every((r) => r.headers.apikey === 'service-key-for-tests'))

  const out = await call(logout, req('POST', '/api/admin/logout', { cookie }))
  assert.match(out.headers['Set-Cookie'], /Max-Age=0/)
})

test('bad input is refused before it reaches the database', async () => {
  const cookie = await signIn()
  const before = requests.length
  const cases = [
    { title: 'x', schedule: { onlineLinks: [{ platform: 'Zoom', link: 'javascript:alert(1)' }] } },
    { title: 'x', schedule: { onlineLinks: [{ platform: 'Zoom', link: 'data:text/html,hi' }] } },
    { title: '' },
    { title: 'x', status: 'deleted' },
    { title: 'x', is_admin: true },
    { title: 'x'.repeat(201) },
    { title: 'x', schedule: { recurring: { days: [9] } } },
    { title: 'x', schedule: { recurring: { start_time: '25:00' } } },
    { title: 'x', category: 'not json' },
  ]
  for (const body of cases) {
    const res = await call(sessions, req('POST', '/api/admin/sessions', { cookie, body }))
    assert.equal(res.status, 400, JSON.stringify(body))
  }
  const badId = await call(sessions, req('PATCH', '/api/admin/sessions?id=1&or=(id.gt.0)', { cookie, body: { status: 'draft' } }))
  assert.equal(badId.status, 200) // extra params are ignored, only ?id is used
  const injected = await call(sessions, req('DELETE', '/api/admin/sessions?id=' + encodeURIComponent('1,2'), { cookie }))
  assert.equal(injected.status, 400)
  assert.equal(requests.length - before, 1)
})

test('cross-site requests are blocked even with a session cookie', async () => {
  const cookie = await signIn()
  const noHeader = await call(sessions, req('DELETE', '/api/admin/sessions?id=1', { cookie, headers: { 'x-halqoh-admin': '' } }))
  assert.equal(noHeader.status, 403)
  const otherSite = await call(sessions, req('DELETE', '/api/admin/sessions?id=1', { cookie, headers: { origin: 'https://evil.example' } }))
  assert.equal(otherSite.status, 403)
  const loginCsrf = await call(login, req('POST', '/api/admin/login', { body: { password: PASSWORD }, headers: { origin: 'https://evil.example' } }))
  assert.equal(loginCsrf.status, 403)
  assert.equal(rows.length, 2)
})

test('database error details stay out of the response', async () => {
  const cookie = await signIn()
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'wrong-key'
  const res = await call(sessions, req('GET', '/api/admin/sessions', { cookie }))
  assert.equal(res.status, 502)
  assert.ok(!JSON.stringify(res.data).includes('bad key'))
})
