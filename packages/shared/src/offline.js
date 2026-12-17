/** Registers the offline service worker in production builds. */
export function enableOffline() {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

/** Clears the crawler-friendly fallback markup before the app mounts. */
export function takeOver(target) {
  target.textContent = ''
  target.removeAttribute('data-prerender')
  return target
}
