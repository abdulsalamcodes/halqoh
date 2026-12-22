// App-like behaviour for every Maqsid app: service worker registration, a
// quiet "new version" prompt, an unobtrusive install hint and iOS fixes.
// Call initPwa() once from every page entry.

const ua = navigator.userAgent
const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
const isTouch = window.matchMedia('(pointer: coarse)').matches

const STORE = 'maqsid.pwa'
const OLD_STORE = 'halqoh.pwa' // Halqah's key before the apps shared this file
const HINT_SNOOZE_DAYS = 21
const HINT_MIN_VISITS = 3

function readStore() {
  try { return JSON.parse(localStorage.getItem(STORE) || localStorage.getItem(OLD_STORE)) || {} } catch { return {} }
}
function writeStore(patch) {
  try { localStorage.setItem(STORE, JSON.stringify({ ...readStore(), ...patch })) } catch {}
}

// ── Small toast used for the update and install prompts ───────────────────
let styleAdded = false
let toastBottom = '5rem'
function addStyles() {
  if (styleAdded) return
  styleAdded = true
  const style = document.createElement('style')
  style.textContent = `
.mq-toast{position:fixed;left:50%;bottom:calc(${toastBottom} + env(safe-area-inset-bottom,0px));
  transform:translate(-50%,12px);opacity:0;z-index:150;display:flex;align-items:center;gap:.6rem;
  width:max-content;max-width:calc(100vw - 2rem);padding:.6rem .6rem .6rem 1rem;border-radius:16px;
  background:rgba(251,250,246,.97);border:1px solid rgba(24,32,28,.12);color:#18201C;
  box-shadow:0 2px 6px rgba(24,32,28,.06),0 14px 40px rgba(24,32,28,.14);font:500 .8rem/1.4 'IBM Plex Sans',system-ui,-apple-system,sans-serif;
  -webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);
  transition:opacity .25s ease,transform .3s cubic-bezier(.22,1,.36,1);-webkit-user-select:none;user-select:none}
.mq-toast.show{opacity:1;transform:translate(-50%,0)}
.mq-toast p{margin:0;flex:1;min-width:0}
.mq-toast svg{width:16px;height:16px;vertical-align:-3px}
.mq-toast button{border:0;cursor:pointer;font:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.mq-toast .mq-go{background:#2E6A55;color:#F4F1EA;border-radius:999px;padding:.45rem .9rem;font-weight:600;white-space:nowrap}
.mq-toast .mq-x{background:none;color:rgba(24,32,28,.45);width:32px;height:32px;border-radius:50%;
  display:grid;place-items:center;font-size:1.1rem;line-height:1}
@media print{.mq-toast{display:none}}
@media (prefers-reduced-motion: reduce){.mq-toast{transition:none}}`
  document.head.appendChild(style)
}

let current = null
function showToast({ html, action, onAction, onClose, label }) {
  addStyles()
  if (current) current.remove()
  const el = document.createElement('div')
  el.className = 'mq-toast'
  el.setAttribute('role', 'status')
  el.setAttribute('aria-live', 'polite')
  if (label) el.setAttribute('aria-label', label)
  el.innerHTML = `<p>${html}</p>` +
    (action ? `<button type="button" class="mq-go">${action}</button>` : '') +
    '<button type="button" class="mq-x" aria-label="Dismiss">×</button>'
  const close = () => {
    el.classList.remove('show')
    setTimeout(() => el.remove(), 300)
    if (current === el) current = null
  }
  el.querySelector('.mq-x').addEventListener('click', () => { close(); onClose?.() })
  el.querySelector('.mq-go')?.addEventListener('click', () => { close(); onAction?.() })
  document.body.appendChild(el)
  current = el
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('show')))
  return close
}

let registration = null
let started = false

/**
 * @param {object} o
 * @param {string} o.name          app name used in the prompts
 * @param {string} [o.toastBottom] CSS length: how far above the bottom edge
 *                                 prompts sit, clear of the app's own bars
 */
export function initPwa({ name, toastBottom: bottom } = {}) {
  if (started) return
  started = true
  if (bottom) toastBottom = bottom

  // ── iOS: stop the zoom-in when a small text field is focused ────────────
  // iOS still allows pinch-zoom with maximum-scale set, so this keeps
  // accessibility while removing the jumpy focus zoom.
  if (isIOS) {
    const vp = document.querySelector('meta[name="viewport"]')
    if (vp && !/maximum-scale/.test(vp.content)) vp.content += ', maximum-scale=1'
  }

  // Lets CSS tell an installed app from a browser tab.
  document.documentElement.classList.toggle('is-standalone', isStandalone())

  // ── Service worker ───────────────────────────────────────────────────────
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    const hadController = !!navigator.serviceWorker.controller
    let reloading = false

    // A new build took over this page: offer a refresh. If it's ignored, the
    // next page opened is the new version anyway.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return
      showToast({
        html: `A new version of ${name} is ready.`,
        action: 'Refresh',
        onAction: () => { reloading = true; window.location.reload() },
      })
    })

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((reg) => { registration = reg })
        .catch(() => {})
    }
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })

    // Installed apps on phones are resumed rather than reopened, so look for
    // a new build whenever the app comes back to the foreground.
    let lastCheck = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !registration || !navigator.onLine) return
      if (Date.now() - lastCheck < 30 * 60 * 1000) return
      lastCheck = Date.now()
      registration.update().catch(() => {})
    })
  }

  // ── Install hint ─────────────────────────────────────────────────────────
  let deferredPrompt = null

  const hintAllowed = () => {
    if (isStandalone() || !isTouch) return false
    const store = readStore()
    if (store.installed) return false
    if (store.snoozedAt && Date.now() - store.snoozedAt < HINT_SNOOZE_DAYS * 864e5) return false
    return (store.visits || 0) >= HINT_MIN_VISITS
  }
  const snooze = () => writeStore({ snoozedAt: Date.now() })

  const showAndroidHint = () => {
    if (!deferredPrompt || !hintAllowed()) return
    showToast({
      html: `Install ${name} for quick, offline access.`,
      action: 'Install',
      onClose: snooze,
      onAction: async () => {
        const prompt = deferredPrompt
        deferredPrompt = null
        if (!prompt) return
        prompt.prompt()
        try {
          const { outcome } = await prompt.userChoice
          if (outcome !== 'accepted') snooze()
        } catch { snooze() }
      },
    })
  }

  const showIOSHint = () => {
    if (!isIOS || !hintAllowed()) return
    // Only browsers that can add to the Home Screen; in-app browsers can't.
    if (!/Safari/.test(ua) || /FBAN|FBAV|Instagram|Line\/|GSA\/|Snapchat|Twitter/.test(ua)) return
    const share = '<svg viewBox="0 0 24 24" fill="none" stroke="#2E6A55" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 11v8a2 2 0 002 2h10a2 2 0 002-2v-8"/></svg>'
    showToast({
      html: `Install ${name}: tap ${share} Share, then “Add to Home Screen”.`,
      label: `Install ${name}: tap Share, then Add to Home Screen`,
      onClose: snooze,
    })
  }

  writeStore({ visits: (readStore().visits || 0) + 1 })

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event
    setTimeout(showAndroidHint, 8000)
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    writeStore({ installed: true })
    if (current) current.remove()
  })

  if (isIOS) setTimeout(showIOSHint, 8000)
}

// ── Notifications ──────────────────────────────────────────────────────────
// Android Chrome doesn't allow `new Notification()`; it has to go through the
// service worker. Use that when it's there, and fall back elsewhere.
export async function showNotification(title, options = {}) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const reg = registration ||
      ('serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null)
    if (reg && reg.showNotification) {
      await reg.showNotification(title, { data: { url: location.pathname }, ...options })
      return
    }
  } catch {}
  try { new Notification(title, options) } catch {}
}
