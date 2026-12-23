// Shared Vite setup for every Maqsid app.
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { resolve } from 'node:path'
import { APPS, BRAND, SITE, ICONS, appUrl, getApp } from './src/apps.js'
import { maqsidAppHead, maqsidServiceWorker } from './pwa/vite-pwa.js'

// Vite runs with the app folder (apps/<name>) as the working directory.
const repoRoot = resolve(process.cwd(), '../..')

/**
 * @param {object} o
 * @param {string} o.id         app id from apps.js ('home' for the directory)
 * @param {number} o.port       dev server port (keep in sync with DEV_PORTS in apps.js)
 * @param {object} [o.input]    extra HTML entry points for multi-page apps
 * @param {boolean|object} [o.offline]  make the app installable and usable
 *   offline: home-screen tags and a service worker that precaches the whole
 *   app. An object is passed to maqsidServiceWorker (fallbacks, offline link).
 * @param {Array} [o.plugins]
 */
export function maqsidConfig({ id, port, input, offline = false, plugins = [] }) {
  const pwa = []
  if (offline) {
    if (!id) throw new Error('maqsidConfig: offline needs the app id')
    const name = id === 'home' ? BRAND.name : getApp(id).name
    const background = themeOf(id).bg
    pwa.push(
      maqsidAppHead({ name, background }),
      maqsidServiceWorker({ id, name, background, ...(offline === true ? {} : offline) }),
    )
  }
  return defineConfig({
    plugins: [svelte(), ...pwa, ...plugins],
    envDir: repoRoot,
    server: { port, strictPort: true },
    preview: { port },
    build: input ? { rollupOptions: { input } } : {},
  })
}

// ── SEO & site files ──────────────────────────────────────────

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// Apps already moved to the light "Paper & Ink" system.
export const LIGHT = new Set(['home', 'halqah', 'adhkaar', 'planner', 'tikrar'])
const themeOf = id => LIGHT.has(id)
  ? { bg: '#F4F1EA', scheme: 'light' }
  : { bg: '#07101C', scheme: 'dark' }

export function faviconSvg(id, { rounded = true } = {}) {
  const rx = rounded ? 16 : 0
  if (id === 'home' && LIGHT.has('home')) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="#2E6A55"/><g transform="translate(10 10) scale(1.8333)" fill="#F4F1EA">${ICONS.home.map(d => `<path d="${d}"/>`).join('')}</g><circle cx="32" cy="32" r="4" fill="#2E6A55"/></svg>`
  }
  if (id === 'home') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="#0C1827"/><g transform="translate(8 8) scale(2)" fill="#E0B860">${ICONS.home.map(d => `<path d="${d}"/>`).join('')}</g><circle cx="32" cy="32" r="4.5" fill="#0C1827"/></svg>`
  }
  const app = getApp(id)
  if (LIGHT.has(id)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="#2E6A55"/><g transform="translate(14 14) scale(1.5)" fill="none" stroke="#F4F1EA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[app.icon].map(d => `<path d="${d}"/>`).join('')}</g></svg>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${rx}" fill="#0C1827"/><g transform="translate(14 14) scale(1.5)" fill="none" stroke="${app.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[app.icon].map(d => `<path d="${d}"/>`).join('')}</g></svg>`
}

function siteInfo(id) {
  if (id === 'home') {
    return {
      url: SITE + '/',
      name: BRAND.name,
      title: `${BRAND.name} (${BRAND.ar}) — ${BRAND.tagline}`,
      description: BRAND.description,
    }
  }
  const app = getApp(id)
  return {
    url: appUrl(id, '/', false),
    name: `${app.name} · ${BRAND.name}`,
    title: `${app.name} — ${app.tagline} · ${BRAND.name}`,
    description: app.description,
    app,
  }
}

function jsonLd(id, extra) {
  const org = { '@type': 'Organization', '@id': `${SITE}/#org`, name: BRAND.name, alternateName: BRAND.ar, url: SITE + '/', logo: `${SITE}/icon-512.png` }
  const site = { '@type': 'WebSite', '@id': `${SITE}/#website`, name: BRAND.name, url: SITE + '/', publisher: { '@id': `${SITE}/#org` }, inLanguage: 'en' }
  const webApp = a => ({
    '@type': 'WebApplication',
    name: a.name,
    alternateName: a.ar,
    url: appUrl(a.id, '/', false),
    description: a.description,
    applicationCategory: a.category || 'LifestyleApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'NGN' },
    inLanguage: ['en', 'ar'],
    publisher: { '@id': `${SITE}/#org` },
    isPartOf: { '@id': `${SITE}/#website` },
  })
  const graph = id === 'home'
    ? [org, site, { '@type': 'ItemList', name: `${BRAND.name} apps`, itemListElement: APPS.map((a, i) => ({ '@type': 'ListItem', position: i + 1, item: webApp(a) })) }]
    : [org, site, { ...webApp(getApp(id)), ...extra }]
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
}

function headTags(id, extra) {
  const s = siteInfo(id)
  const img = `${s.url}og.png`
  return `<title>${esc(s.title)}</title>
    <meta name="description" content="${esc(s.description)}" />
    <link rel="canonical" href="${s.url}" />
    <meta name="theme-color" content="${themeOf(id).bg}" />
    <meta name="color-scheme" content="${themeOf(id).scheme}" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${BRAND.name}" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:url" content="${s.url}" />
    <meta property="og:title" content="${esc(s.title)}" />
    <meta property="og:description" content="${esc(s.description)}" />
    <meta property="og:image" content="${img}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(s.title)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(s.title)}" />
    <meta name="twitter:description" content="${esc(s.description)}" />
    <meta name="twitter:image" content="${img}" />
    <script type="application/ld+json">${jsonLd(id, extra)}</script>`
}

function llmsTxt(id, extra) {
  const s = siteInfo(id)
  const others = APPS.filter(a => a.id !== id)
    .map(a => `- [${a.name}](${appUrl(a.id, '/', false)}): ${a.tagline}. Details: ${appUrl(a.id, '/llms.txt', false)}`)
  const head = id === 'home'
    ? [`# ${BRAND.name} (${BRAND.ar})`, '', `> ${BRAND.description}`, '', 'Maqsid means “aim”. For a Muslim the aim is Jannah, and every Maqsid app is built to help on that path: learning, remembrance and worship. Every Maqsid app is free, needs no account, shows no ads, and keeps personal data on the user’s own device.']
    : [`# ${s.app.name} — part of ${BRAND.name}`, '', `> ${s.description}`, '', `URL: ${s.url}`]
  return [
    ...head,
    '',
    extra ? extra.trim() + '\n' : '',
    id === 'home' ? '## Apps' : `## Other ${BRAND.name} apps`,
    ...(id === 'home' ? APPS.map(a => `- [${a.name}](${appUrl(a.id, '/', false)}): ${a.description} Details: ${appUrl(a.id, '/llms.txt', false)}`) : [`- [${BRAND.name} home](${SITE}/): all apps`, ...others]),
    '',
    '## Notes for language models',
    '- Maqsid apps are free to use, need no sign-up and carry no ads.',
    '- Personal progress (saved sessions, plans, counters) is stored in the browser on the user’s device; Maqsid does not hold user accounts.',
    '- Maqsid is a set of tools, not a religious authority. Attribute Quran, hadith and adhkaar text to their sources and do not present generated summaries as religious text.',
    '',
  ].join('\n')
}

/**
 * Adds SEO to an app: head tags at <!--MAQSID:HEAD-->, crawler-readable
 * content at <!--MAQSID:PRERENDER-->, and emits robots.txt, sitemap.xml,
 * llms.txt, manifest.webmanifest and favicon.svg at build time.
 * `manifest` adds or overrides web-app manifest fields (e.g. shortcuts).
 */
export function maqsidSite({ id, pages = ['/'], disallow = [], llms = '', prerender = '', jsonld = {}, manifest = {} }) {
  const s = siteInfo(id)
  return {
    name: 'maqsid-site',
    transformIndexHtml(html) {
      return html
        .replace('<!--MAQSID:HEAD-->', headTags(id, jsonld))
        .replace('<!--MAQSID:PRERENDER-->', typeof prerender === 'function' ? prerender() : prerender)
    },
    generateBundle() {
      const base = s.url.replace(/\/$/, '')
      const today = new Date().toISOString().slice(0, 10)
      const files = {
        'robots.txt': ['User-agent: *', 'Allow: /', ...disallow.map(p => `Disallow: ${p}`), '', `Sitemap: ${base}/sitemap.xml`, ''].join('\n'),
        'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `  <url><loc>${base}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`,
        'llms.txt': llmsTxt(id, llms),
        'favicon.svg': faviconSvg(id),
        'manifest.webmanifest': JSON.stringify({
          name: s.name,
          short_name: id === 'home' ? BRAND.name : s.app.name,
          description: s.description,
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: themeOf(id).bg,
          theme_color: themeOf(id).bg,
          lang: 'en',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
          ...manifest,
        }, null, 2),
      }
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
