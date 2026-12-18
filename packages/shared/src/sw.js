// Offline support: pages are network-first (fresh when online, cached
// when not); scripts, styles, fonts and images are cache-first.
const CACHE = 'maqsid-__VERSION__'

self.addEventListener('install', e => {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then(c => c.add('/')).catch(() => {}))
})

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'
  if (url.origin !== location.origin && !fonts) return

  const store = res => {
    if (res && (res.ok || res.type === 'opaque')) {
      const copy = res.clone()
      caches.open(CACHE).then(c => c.put(req, copy))
    }
    return res
  }

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(store).catch(() => caches.match(req).then(m => m || caches.match('/'))))
    return
  }
  e.respondWith(caches.match(req).then(m => m || fetch(req).then(store)))
})
