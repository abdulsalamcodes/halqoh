// Builds a service worker for a pretend app and runs it against a small
// in-memory model of the browser's caches and network, offline and online.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import { buildServiceWorker, maqsidAppHead } from '../pwa/vite-pwa.js'

const ORIGIN = 'https://adhkaar.maqsid.ng'
const FONT_SHEET = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans&display=swap'
const TEXT_SHEET = 'https://fonts.googleapis.com/css2?family=Amiri&text=%DB%9D&display=swap'

function makeDist() {
  const dir = mkdtempSync(join(tmpdir(), 'maqsid-sw-'))
  const out = join(dir, 'dist')
  const pub = join(dir, 'public')
  mkdirSync(join(out, 'assets'), { recursive: true })
  mkdirSync(pub, { recursive: true })
  writeFileSync(join(out, 'index.html'), `<html><head><link href="${FONT_SHEET.replace(/&/g, '&amp;')}" rel="stylesheet"><link href="${TEXT_SHEET.replace(/&/g, '&amp;')}" rel="stylesheet"></head><body>home</body></html>`)
  writeFileSync(join(out, 'calendar.html'), '<html>calendar</html>')
  writeFileSync(join(out, 'assets', 'index-abc.js'), 'console.log(1)')
  writeFileSync(join(out, 'assets', 'index-abc.css'), 'body{}')
  writeFileSync(join(out, 'manifest.webmanifest'), '{}')
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', 'og.png']) writeFileSync(join(out, f), f)
  for (const f of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'maskable-512.png', 'og.png']) {
    writeFileSync(join(pub, f), f)
    writeFileSync(join(out, f), f)
  }
  const bundle = ['index.html', 'calendar.html', 'assets/index-abc.js', 'assets/index-abc.css', 'assets/index-abc.js.map', 'manifest.webmanifest', 'robots.txt', 'sitemap.xml', 'llms.txt']
  return { dir, out, pub, bundle }
}

// ── A small model of the Cache Storage and fetch APIs ──────────────────────
class Res {
  constructor(body = '', { status = 200, headers = {}, type = 'basic' } = {}) {
    this.body = body; this.status = status; this.ok = status >= 200 && status < 300
    this.headers = new Map(Object.entries(headers)); this.type = type
  }
  clone() { return new Res(this.body, { status: this.status, headers: Object.fromEntries(this.headers), type: this.type }) }
  async text() { return this.body }
}
class Req {
  constructor(url, init = {}) {
    this.url = new URL(typeof url === 'string' ? url : url.url, ORIGIN).href
    this.method = init.method || 'GET'; this.mode = init.mode || 'cors'
    this.headers = new Map(Object.entries(init.headers || {}))
  }
}
const keyOf = (r, ignoreSearch) => {
  const u = new URL(typeof r === 'string' ? r : r.url, ORIGIN)
  return ignoreSearch ? u.origin + u.pathname : u.href
}
function makeCaches() {
  const stores = new Map()
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map())
    const m = stores.get(name)
    return {
      async add(r) { return this.addAll([r]) },
      async addAll(list) {
        for (const r of list) {
          const res = await globalThis.__net(new Req(r))
          if (!res.ok) throw new TypeError('addAll failed for ' + keyOf(r))
          m.set(keyOf(r), res)
        }
      },
      async put(r, res) { m.set(keyOf(r), res) },
      async match(r, o = {}) {
        if (o.ignoreSearch) { for (const [k, v] of m) if (keyOf(k, true) === keyOf(r, true)) return v.clone() }
        return m.get(keyOf(r))?.clone()
      },
      async keys() { return [...m.keys()].map((k) => new Req(k)) },
      async delete(r) { return m.delete(keyOf(r)) },
    }
  }
  return {
    stores,
    open,
    async keys() { return [...stores.keys()] },
    async delete(n) { return stores.delete(n) },
    async match(r, o = {}) {
      const names = o.cacheName ? [o.cacheName] : [...stores.keys()]
      for (const n of names) { if (!stores.has(n)) continue; const hit = await (await open(n)).match(r, o); if (hit) return hit }
    },
  }
}

function loadWorker(source, files) {
  let online = true
  const listeners = {}
  const caches = makeCaches()
  const net = async (req) => {
    if (!online) throw new TypeError('Failed to fetch')
    const u = new URL(req.url)
    if (u.hostname === 'fonts.googleapis.com') {
      return u.searchParams.has('text')
        ? new Res("@font-face { src: url(https://fonts.gstatic.com/s/amiri/x.woff2) }")
        : new Res('/* arabic */ @font-face { src: url(https://fonts.gstatic.com/s/ar.woff2) }\n/* cyrillic */ @font-face { src: url(https://fonts.gstatic.com/s/cy.woff2) }\n/* latin */ @font-face { src: url(https://fonts.gstatic.com/s/la.woff2) }')
    }
    if (u.hostname === 'fonts.gstatic.com') return new Res('font')
    if (u.origin === ORIGIN) {
      const path = decodeURI(u.pathname).replace(/^\//, '') || 'index.html'
      if (files[path] !== undefined) return new Res(files[path], { headers: { 'Content-Type': 'text/html' } })
      return new Res('not found', { status: 404 })
    }
    return new Res('remote ' + u.href)
  }
  globalThis.__net = net
  const self = {
    location: new URL(ORIGIN + '/sw.js'),
    addEventListener: (t, fn) => { listeners[t] = fn },
    skipWaiting: async () => {},
    clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} },
  }
  const ctx = vm.createContext({ self, caches, fetch: (r, i) => net(r instanceof Req ? r : new Req(r, i)), Request: Req, Response: Res, URL, RegExp, Promise, Set, Map, JSON, console })
  vm.runInContext(source, ctx)
  const run = async (type, event = {}) => {
    let p, responded
    const ev = { ...event, waitUntil: (x) => { p = x }, respondWith: (x) => { responded = x } }
    listeners[type](ev)
    if (p) await p
    return responded ? await responded : undefined
  }
  return {
    caches,
    setOnline: (v) => { online = v },
    install: () => run('install'),
    activate: () => run('activate'),
    fetch: async (url, init) => run('fetch', { request: new Req(url, init) }),
  }
}

test('precaches the app shell, icons and fonts, and skips crawler files', () => {
  const d = makeDist()
  try {
    const { urls, fontSheets, version } = buildServiceWorker(d.bundle, d.out, d.pub, { id: 'adhkaar', name: 'Adhkaar', background: '#F4F1EA' })
    assert.match(version, /^[0-9a-f]{12}$/)
    for (const u of ['/index.html', '/calendar.html', '/assets/index-abc.js', '/assets/index-abc.css', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/maskable-512.png']) assert.ok(urls.includes(u), u)
    for (const u of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/og.png', '/assets/index-abc.js.map']) assert.ok(!urls.includes(u), u)
    assert.deepEqual(fontSheets.sort(), [FONT_SHEET, TEXT_SHEET].sort())
    const sw = readFileSync(join(d.out, 'sw.js'), 'utf8')
    assert.ok(!/__MAQSID_/.test(sw), 'all placeholders filled')
  } finally { rmSync(d.dir, { recursive: true, force: true }) }
})

test('big optional files are left out of the precache', () => {
  const d = makeDist()
  try {
    const opts = { id: 'adhkaar', name: 'Adhkaar', background: '#F4F1EA' }
    const { urls } = buildServiceWorker(d.bundle, d.out, d.pub, { ...opts, onDemand: /index-abc\.css$/ })
    assert.ok(!urls.includes('/assets/index-abc.css') && urls.includes('/assets/index-abc.js'))
  } finally { rmSync(d.dir, { recursive: true, force: true }) }
})

test('version changes when a file changes', () => {
  const d = makeDist()
  try {
    const opts = { id: 'adhkaar', name: 'Adhkaar', background: '#F4F1EA' }
    const a = buildServiceWorker(d.bundle, d.out, d.pub, opts).version
    assert.equal(buildServiceWorker(d.bundle, d.out, d.pub, opts).version, a)
    writeFileSync(join(d.out, 'assets', 'index-abc.js'), 'console.log(2)')
    assert.notEqual(buildServiceWorker(d.bundle, d.out, d.pub, opts).version, a)
  } finally { rmSync(d.dir, { recursive: true, force: true }) }
})

async function installed(opts = {}) {
  const d = makeDist()
  buildServiceWorker(d.bundle, d.out, d.pub, { id: 'adhkaar', name: 'Adhkaar', background: '#F4F1EA', ...opts })
  const files = {}
  for (const f of [...d.bundle, 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'maskable-512.png']) {
    try { files[f] = readFileSync(join(d.out, f), 'utf8') } catch {}
  }
  const sw = loadWorker(readFileSync(join(d.out, 'sw.js'), 'utf8'), files)
  rmSync(d.dir, { recursive: true, force: true })
  // Caches left by earlier service workers on the same site.
  await (await sw.caches.open('maqsid-lq3k9x')).put('/', new Res('old'))
  await (await sw.caches.open('halqoh-shell-123')).put('/', new Res('old'))
  await (await sw.caches.open('other-app-cache')).put('/', new Res('keep'))
  await sw.install()
  await sw.activate()
  return sw
}

test('install fills one shell cache and activate removes old ones', async () => {
  const sw = await installed()
  const names = await sw.caches.keys()
  assert.ok(names.some((n) => /^maqsid-adhkaar-shell-[0-9a-f]{12}$/.test(n)))
  assert.ok(names.includes('maqsid-adhkaar-fonts-v1'))
  assert.ok(!names.includes('maqsid-lq3k9x'))
  assert.ok(!names.includes('halqoh-shell-123'))
  assert.ok(names.includes('other-app-cache'), 'caches of other code are left alone')
  const fonts = await sw.caches.open('maqsid-adhkaar-fonts-v1')
  const fontKeys = (await fonts.keys()).map((r) => r.url)
  assert.ok(fontKeys.includes('https://fonts.gstatic.com/s/la.woff2'))
  assert.ok(fontKeys.includes('https://fonts.gstatic.com/s/ar.woff2'))
  assert.ok(fontKeys.includes('https://fonts.gstatic.com/s/amiri/x.woff2'), 'unlabelled &text= sheet fetched whole')
  assert.ok(!fontKeys.includes('https://fonts.gstatic.com/s/cy.woff2'), 'other subsets skipped')
})

test('offline: pages, assets and fonts open from the cache', async () => {
  const sw = await installed()
  sw.setOnline(false)
  assert.equal((await sw.fetch('/', { mode: 'navigate' })).body.includes('home'), true)
  assert.equal((await sw.fetch('/?ref=x', { mode: 'navigate' })).body.includes('home'), true)
  assert.equal((await sw.fetch('/calendar', { mode: 'navigate' })).body, '<html>calendar</html>')
  assert.equal((await sw.fetch('/calendar.html', { mode: 'navigate' })).body, '<html>calendar</html>')
  assert.equal((await sw.fetch('/assets/index-abc.js')).body, 'console.log(1)')
  assert.equal((await sw.fetch('/icon-192.png')).body, 'icon-192.png')
  assert.equal((await sw.fetch('https://fonts.gstatic.com/s/la.woff2')).body, 'font')
  assert.ok((await sw.fetch(FONT_SHEET)).body.includes('latin'))
})

test('offline: unknown pages fall back to the app, or to the offline page', async () => {
  const sw = await installed()
  sw.setOnline(false)
  assert.ok((await sw.fetch('/anything', { mode: 'navigate' })).body.includes('home'), 'default fallback is the home page')

  const hq = await installed({
    fallbacks: [['^/(teachers|sessions)/', '/index.html']],
    offline: { href: '/mysessions.html', label: 'Open saved sessions', text: 'Your saved sessions are still here.' },
  })
  hq.setOnline(false)
  assert.ok((await hq.fetch('/teachers/some-name', { mode: 'navigate' })).body.includes('home'))
  const page = await hq.fetch('/elsewhere', { mode: 'navigate' })
  assert.match(page.body, /You're offline/)
  assert.match(page.body, /href="\/mysessions.html"/)
  assert.equal(page.headers.get('Content-Type'), 'text/html; charset=utf-8')
})

test('online: uncached pages and files come from the network; other sites are left alone', async () => {
  const sw = await installed()
  const img = await sw.fetch('/images/new.png')
  assert.equal(img.status, 404)
  assert.equal(await sw.fetch('https://example.com/lecture.mp3'), undefined, 'not intercepted')
  assert.equal(await sw.fetch('/sw.js'), undefined, 'sw.js always from the network')
  assert.equal(await sw.fetch('/x', { method: 'POST' }), undefined, 'only GET is handled')
})

test('home-screen tags: added everywhere, manifest only where the SEO head is missing', () => {
  const plugin = maqsidAppHead({ name: 'Halqah', background: '#F4F1EA' })
  plugin.configResolved({ publicDir: '/nonexistent' })
  const withHead = plugin.transformIndexHtml('<head><!--MAQSID:HEAD--></head>')
  const names = withHead.tags.map((t) => t.attrs?.name || t.attrs?.rel || t.tag)
  assert.ok(names.includes('apple-mobile-web-app-capable'))
  assert.ok(names.includes('apple-mobile-web-app-title'))
  assert.ok(!names.includes('manifest'))
  const bare = plugin.transformIndexHtml('<head><title>Calendar</title></head>')
  const bareNames = bare.tags.map((t) => t.attrs?.name || t.attrs?.rel || t.tag)
  assert.ok(bareNames.includes('manifest'))
  assert.ok(bareNames.includes('theme-color'))
  assert.ok(!bareNames.includes('apple-touch-startup-image'), 'no launch screens without splash files')
})
