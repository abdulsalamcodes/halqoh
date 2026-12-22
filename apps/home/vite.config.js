import { maqsidConfig, maqsidSite } from '@maqsid/shared/vite'
import { APPS, ICONS, appUrl } from '@maqsid/shared/apps.js'

const svg = (paths, cls = '') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths.map(d => `<path d="${d}"/>`).join('')}</svg>`

// Renders the app directory from the shared list, so the home page is
// plain HTML that search engines and link previews read in full.
function appCards() {
  let dev = false
  return {
    name: 'maqsid-home-apps',
    configureServer() { dev = true },
    transformIndexHtml(html) {
      const rows = APPS.map((a, i) => {
        const url = appUrl(a.id, '/', dev)
        return `
          <li style="--i:${i}">
            <a class="row" href="${url}" data-app="${a.id}">
              <span class="row-no mono">${String(i + 1).padStart(2, '0')}</span>
              <span class="row-icon">${svg(ICONS[a.icon])}</span>
              <span class="row-main">
                <span class="row-name">${a.name}<span class="row-ar" lang="ar">${a.ar}</span></span>
                <span class="row-tag">${a.tagline}</span>
              </span>
              <span class="row-flag mono"></span>
              <span class="row-go">${svg(ICONS.arrow)}</span>
            </a>
          </li>`
      }).join('') + `
          <li class="soon" style="--i:${APPS.length}">
            <span class="row-no mono">${String(APPS.length + 1).padStart(2, '0')}</span>
            <span>More on the way, in sha Allah</span>
          </li>`
      return html.replace('<!--MAQSID:APPS-->', rows).replace('<!--MAQSID:COUNT-->', String(APPS.length))
    },
  }
}

export default maqsidConfig({
  id: 'home',
  port: 5170,
  offline: true,
  plugins: [
    appCards(),
    maqsidSite({
      id: 'home',
      llms: `## Principles
- One aim: every Maqsid app exists to help Muslims on the path to Jannah, through learning, remembrance and worship.
- Free, with no sign-up and no ads.
- Data stays on the user's device.
- Light and fast; apps that don't need the internet keep working offline.`,
    }),
  ],
})
