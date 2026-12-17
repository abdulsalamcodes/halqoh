/* Halqah service worker.
 *
 * This file is a template: at build time vite.config.js fills in the
 * version and the list of files to precache, and writes it to dist/sw.js.
 *
 * Strategy
 * - App shell (HTML pages, JS, CSS, icons) is precached per build and served
 *   cache-first, so pages open instantly and Adhkaar works fully offline.
 * - Each build has its own cache. A new build installs in the background and
 *   takes over straight away; open pages get a small "Refresh" prompt and the
 *   next page you open is the new version, so nobody stays on an old build.
 * - Live session data (Supabase) is always fetched from the network. The last
 *   good response is kept only as an offline fallback.
 * - Google Fonts are cached so the Arabic text keeps its typeface offline.
 * - The admin page and the server routes under /api/ are never cached.
 */

const VERSION = '__HALQOH_VERSION__'
const PRECACHE_URLS = __HALQOH_PRECACHE__
const FONT_SHEETS = __HALQOH_FONT_SHEETS__

const PREFIX = 'halqoh-'
const SHELL_CACHE = `${PREFIX}shell-${VERSION}`
const RUNTIME_CACHE = `${PREFIX}runtime-v1`
const FONT_CACHE = `${PREFIX}fonts-v1`
const DATA_CACHE = `${PREFIX}data-v1`
const KEEP = new Set([SHELL_CACHE, RUNTIME_CACHE, FONT_CACHE, DATA_CACHE])

const MAX_RUNTIME_ENTRIES = 60
const MAX_FONT_ENTRIES = 40
const MAX_DATA_ENTRIES = 25
const FONT_SUBSETS = /\/\*\s*(latin|arabic)\s*\*\//

// ── Install: precache this build's app shell ───────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE)
    // cache: 'reload' skips the HTTP cache so we never precache a stale file.
    await cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: 'reload' })))
    // Fonts are a nice-to-have: never let them fail the install.
    try { await warmFonts() } catch (_) {}
    await self.skipWaiting()
  })())
})

// ── Activate: drop old builds, take control of open pages ──────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(
      names
        .filter((name) => name.startsWith(PREFIX) && !KEEP.has(name))
        .map((name) => caches.delete(name)),
    )
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'GET_VERSION' && event.ports[0]) {
    event.ports[0].postMessage(VERSION)
  }
})

// ── Fetch routing ──────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  if (url.origin === self.location.origin) {
    if (url.pathname === '/sw.js') return
    // Server routes (the admin API) and the admin page always go to the network.
    if (url.pathname.startsWith('/api/')) return
    if (isAdmin(url) || isAdmin(safeUrl(request.referrer))) return

    if (request.mode === 'navigate') {
      event.respondWith(handleNavigation(event, url))
      return
    }
    event.respondWith(handleStatic(request, url))
    return
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(handleFont(event, request))
    return
  }

  // Supabase REST reads: network first, last good copy when offline.
  if (url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/rest/v1/')) {
    event.respondWith(handleData(event, request))
  }
  // Everything else (audio, other sites) goes straight to the network.
})

function safeUrl(value) {
  try { return value ? new URL(value) : null } catch (_) { return null }
}

function isAdmin(url) {
  return !!url && url.origin === self.location.origin &&
    (url.pathname === '/admin.html' || url.pathname === '/admin')
}

// Map a navigation URL to the precached page for it: "/" → "/index.html",
// "/adhkaar" → "/adhkaar.html". Query strings are ignored.
function pageKey(url) {
  let path = url.pathname
  if (path === '/' || path === '') return '/index.html'
  if (path.endsWith('/')) path = path.slice(0, -1)
  if (!path.endsWith('.html')) path += '.html'
  return path
}

async function handleNavigation(event, url) {
  // Serve the page from this build's cache, which matches its precached JS
  // and CSS. Pages that aren't part of the app shell come from the network.
  const cached = await caches.match(pageKey(url), { cacheName: SHELL_CACHE })
  if (cached) return cached
  try {
    return await fetch(event.request)
  } catch (_) {
    return offlinePage()
  }
}

async function handleStatic(request, url) {
  const cached = await caches.match(request, { ignoreSearch: url.pathname.startsWith('/assets/') })
  if (cached) return cached

  const response = await fetch(request)
  // Keep a copy of other same-origin files (images and the like) for offline use.
  if (response.ok && response.type === 'basic' && !request.headers.has('range')) {
    const cache = await caches.open(RUNTIME_CACHE)
    await cache.put(request, response.clone())
    trim(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES)
  }
  return response
}

async function handleFont(event, request) {
  const cache = await caches.open(FONT_CACHE)
  const fromNetwork = () => fetch(request).then(async (response) => {
    if (response.ok || response.type === 'opaque') {
      await cache.put(request, response.clone())
      trim(FONT_CACHE, MAX_FONT_ENTRIES)
    }
    return response
  })

  const cached = await cache.match(request, { ignoreVary: true })
  if (!cached) return fromNetwork()
  // Font files never change at a given URL; stylesheets are refreshed quietly.
  if (new URL(request.url).hostname === 'fonts.googleapis.com') {
    event.waitUntil(fromNetwork().catch(() => {}))
  }
  return cached
}

async function handleData(event, request) {
  const cache = await caches.open(DATA_CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) {
      event.waitUntil(cache.put(request, response.clone()).then(() => trim(DATA_CACHE, MAX_DATA_ENTRIES)))
    }
    return response
  } catch (error) {
    const cached = await cache.match(request, { ignoreVary: true })
    if (cached) return cached
    throw error
  }
}

// Fetch the Google Fonts stylesheets the pages use, and the latin and arabic
// font files they point to, so text looks right on the first offline launch.
// Google labels each @font-face with a comment like "/* latin */".
async function warmFonts() {
  const cache = await caches.open(FONT_CACHE)
  await Promise.all(FONT_SHEETS.map(async (sheetUrl) => {
    const res = await fetch(sheetUrl, { mode: 'cors', credentials: 'omit' })
    if (!res.ok) return
    const css = await res.clone().text()
    await cache.put(sheetUrl, res)

    const wanted = new Set()
    for (const part of css.split(/(?=\/\*\s*[\w-]+\s*\*\/)/)) {
      if (!FONT_SUBSETS.test(part.slice(0, 40))) continue
      const match = part.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)
      if (match) wanted.add(match[1])
    }
    await Promise.all([...wanted].map(async (fontUrl) => {
      if (await cache.match(fontUrl)) return
      const font = await fetch(fontUrl, { mode: 'cors', credentials: 'omit' })
      if (font.ok) await cache.put(fontUrl, font)
    }))
  }))
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i])
}

function offlinePage() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#F4F1EA"><title>Offline – Halqah</title>
<style>html,body{height:100%;margin:0;background:#F4F1EA;color:#18201C;font-family:'IBM Plex Sans',system-ui,-apple-system,sans-serif}
main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;padding:2rem;text-align:center;box-sizing:border-box}
h1{font-weight:500;font-size:1.3rem;margin:0}p{margin:0;color:#4B544E;font-size:.9rem;max-width:22rem;line-height:1.5}
a{color:#F4F1EA;background:#2E6A55;padding:.7rem 1.3rem;border-radius:999px;text-decoration:none;font-weight:500;font-size:.9rem}</style></head>
<body><main><h1>You're offline</h1><p>This page needs a connection. Your saved sessions are still here.</p>
<a href="/mysessions.html">Open saved sessions</a></main></body></html>`
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}

// ── Notifications (session reminders) ──────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
        await client.focus()
        if ('navigate' in client && new URL(client.url).pathname !== new URL(target, self.location.origin).pathname) {
          try { await client.navigate(target) } catch (_) {}
        }
        return
      }
    }
    await self.clients.openWindow(target)
  })())
})
