import { initPwa } from './pwa.js'

/**
 * Makes the app installable and usable offline in production builds:
 * registers the service worker, offers a refresh after a new deploy and an
 * install hint on phones. See pwa.js.
 * @param {string} name  app name used in the prompts
 * @param {object} [options]  passed to initPwa (e.g. toastBottom)
 */
export function enableOffline(name, options = {}) {
  initPwa({ name, ...options })
}

/** Clears the crawler-friendly fallback markup before the app mounts. */
export function takeOver(target) {
  target.textContent = ''
  target.removeAttribute('data-prerender')
  return target
}
