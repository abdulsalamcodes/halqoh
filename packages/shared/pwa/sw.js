/* Maqsid service worker, shared by every app.
 *
 * This file is a template: at build time pwa/vite-pwa.js fills in the app,
 * the version and the list of files to precache, and writes dist/sw.js.
 *
 * Strategy
 * - The app shell (HTML pages, JS, CSS, icons) is precached per build and
 *   served cache-first. Every app's content (sessions, adhkaar, plans) is in
 *   its JS bundle or saved on the device, so each app works fully offline
 *   from the first visit.
 * - Each build has its own cache. A new build installs in the background and
 *   takes over straight away; open pages get a small "Refresh" prompt and the
 *   next page you open is the new version, so nobody stays on an old build.
 * - Google Fonts are cached so Arabic and Latin text keep their typeface.
 * - Anything on another site (lecture audio, join links) goes to the network.
 */

const APP = __MAQSID_APP__
const VERSION = __MAQSID_VERSION__
const PRECACHE_URLS = __MAQSID_PRECACHE__
const FONT_SHEETS = __MAQSID_FONT_SHEETS__
const FALLBACKS = __MAQSID_FALLBACKS__.map(([pattern, page]) => [new RegExp(pattern), page])
const OFFLINE_HTML = __MAQSID_OFFLINE_HTML__

const PREFIX = `maqsid-${APP}-`
const SHELL_CACHE = `${PREFIX}shell-${VERSION}`
const RUNTIME_CACHE = `${PREFIX}runtime-v1`
const FONT_CACHE = `${PREFIX}fonts-v1`
const KEEP = new Set([SHELL_CACHE, RUNTIME_CACHE, FONT_CACHE])
// Caches from earlier service workers on these sites: Halqah's own
// ("halqoh-…") and the first shared one ("zad-<build>", then "maqsid-<build>").
const OLD = /^(halqoh-|zad-|maqsid-[a-z0-9]+$)/

const MAX_RUNTIME_ENTRIES = 60
const MAX_FONT_ENTRIES = 40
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
        .filter((name) => (name.startsWith(PREFIX) && !KEEP.has(name)) || OLD.test(name))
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

  // Everything else (audio, other sites) goes straight to the network.
})

// Map a navigation URL to the precached page for it: "/" → "/index.html",
// "/calendar" → "/calendar.html". Query strings and hashes are ignored.
function pageKey(url) {
  let path = url.pathname
  if (path === '/' || path === '') return '/index.html'
  if (path.endsWith('/')) path = path.slice(0, -1)
  if (path.endsWith('/index.html')) return path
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
    for (const [pattern, page] of FALLBACKS) {
      if (!pattern.test(url.pathname)) continue
      const app = await caches.match(page, { cacheName: SHELL_CACHE })
      if (app) return app
    }
    return new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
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

// Fetch the Google Fonts stylesheets the pages use, and the font files they
// point to, so text looks right on the first offline launch. Google labels
// each @font-face with a comment like "/* latin */"; only the latin and
// arabic ones are fetched. A sheet with no labels (one cut down to a few
// characters with &text=) is small, so all of its files are fetched.
async function warmFonts() {
  const cache = await caches.open(FONT_CACHE)
  await Promise.all(FONT_SHEETS.map(async (sheetUrl) => {
    const res = await fetch(sheetUrl, { mode: 'cors', credentials: 'omit' })
    if (!res.ok) return
    const css = await res.clone().text()
    await cache.put(sheetUrl, res)

    const wanted = new Set()
    const labelled = /\/\*\s*[\w-]+\s*\*\//.test(css)
    for (const part of labelled ? css.split(/(?=\/\*\s*[\w-]+\s*\*\/)/) : [css]) {
      if (labelled && !FONT_SUBSETS.test(part.slice(0, 40))) continue
      for (const match of part.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)) wanted.add(match[1])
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

// ── Notifications (Halqah's session reminders) ─────────────────────────────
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
