// Installable-app (PWA) build pieces shared by every Maqsid app:
// - home-screen tags (and, where an app has them, iOS launch screens) in
//   every page's <head>, plus the manifest link on pages that lack it;
// - dist/sw.js built from pwa/sw.js with this build's file list, the
//   Google Fonts the pages use, and a version hash of everything precached.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

// Files from public/ an installed app needs offline. The manifest and
// favicon.svg are build assets (from maqsidSite), so they're precached anyway.
const PUBLIC_PRECACHE = ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png']

// Site files crawlers read; no use offline.
const SKIP_FILES = /^(robots\.txt|sitemap\.xml|llms\.txt|og\.png)$/

// iOS launch screens from scripts/brand-images.mjs:
// [pixel width, pixel height, CSS device width, CSS device height, pixel ratio]
export const IOS_LAUNCH_SCREENS = [
  [1320, 2868, 440, 956, 3], [1206, 2622, 402, 874, 3], [1290, 2796, 430, 932, 3],
  [1179, 2556, 393, 852, 3], [1284, 2778, 428, 926, 3], [1170, 2532, 390, 844, 3],
  [1125, 2436, 375, 812, 3], [1242, 2688, 414, 896, 3], [828, 1792, 414, 896, 2],
  [1242, 2208, 414, 736, 3], [750, 1334, 375, 667, 2], [640, 1136, 320, 568, 2],
]

function collect(path) {
  if (!existsSync(path)) return []
  if (!statSync(path).isDirectory()) return [path]
  return readdirSync(path).flatMap((name) => collect(join(path, name)))
}

/**
 * Home-screen tags on every page of an app. iOS launch screens are added
 * when the app's public/splash/ folder has them (`npm run images`).
 * @param {object} o
 * @param {string} o.name        name under the home-screen icon
 * @param {string} o.background  page colour, painted before any CSS loads
 */
export function maqsidAppHead({ name, background }) {
  let splash = false
  const link = (attrs) => ({ tag: 'link', attrs, injectTo: 'head' })
  const meta = (n, content) => ({ tag: 'meta', attrs: { name: n, content }, injectTo: 'head' })
  return {
    name: 'maqsid-app-head',
    configResolved(config) {
      splash = !!config.publicDir && existsSync(resolve(config.publicDir, 'splash', 'launch-1170x2532.png'))
    },
    transformIndexHtml(html) {
      const tags = [
        meta('mobile-web-app-capable', 'yes'),
        meta('apple-mobile-web-app-capable', 'yes'),
        meta('apple-mobile-web-app-title', name),
        meta('apple-mobile-web-app-status-bar-style', 'default'),
        // Paint the page colour before any CSS loads, so there's no flash.
        { tag: 'style', children: `html{background:${background}}`, injectTo: 'head-prepend' },
      ]
      // Pages that don't use the shared SEO head still need these to install.
      if (!/rel="manifest"|MAQSID:HEAD/.test(html)) tags.push(link({ rel: 'manifest', href: '/manifest.webmanifest' }))
      if (!/rel="apple-touch-icon"|MAQSID:HEAD/.test(html)) tags.push(link({ rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }))
      if (!/name="theme-color"|MAQSID:HEAD/.test(html)) tags.push(meta('theme-color', background))
      if (splash) {
        for (const [w, h, dw, dh, dpr] of IOS_LAUNCH_SCREENS) {
          tags.push(link({
            rel: 'apple-touch-startup-image',
            href: `/splash/launch-${w}x${h}.png`,
            media: `(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
          }))
        }
      }
      return { html, tags }
    },
  }
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

/**
 * Writes dist/sw.js for an app.
 * @param {object} o
 * @param {string} o.id            app id; names the caches
 * @param {string} o.name          app name, for the offline page
 * @param {string} o.background    offline page colour
 * @param {Array<[string,string]>} [o.fallbacks]
 *   [path regex, page] pairs: a page that isn't cached and can't be fetched
 *   is answered with the first matching precached page. Default: the app's
 *   home page answers every path.
 * @param {{href:string,label:string,text?:string}} [o.offline]
 *   link and text on the offline page, shown when no fallback fits.
 * @param {RegExp} [o.onDemand]
 *   big files not everyone needs: not precached, but kept once fetched.
 */
export function buildServiceWorker(bundleFiles, outDir, publicDir, { id, name, background, fallbacks = [['^/', '/index.html']], offline, onDemand }) {
  // Map each served path to where its bytes are on disk right now.
  const sources = new Map()
  for (const file of bundleFiles) {
    if (!file.endsWith('.map') && !SKIP_FILES.test(file) && !onDemand?.test(file)) sources.set(file, join(outDir, file))
  }
  if (publicDir) {
    for (const full of PUBLIC_PRECACHE.flatMap((p) => collect(resolve(publicDir, p)))) {
      sources.set(relative(publicDir, full).split(sep).join('/'), full)
    }
  }
  const files = [...sources.keys()].filter((file) => existsSync(sources.get(file))).sort()

  const template = readFileSync(resolve(here, 'sw.js'), 'utf8')
  const hash = createHash('sha256').update(template).update(JSON.stringify({ id, name, background, fallbacks, offline }))
  const fontSheets = new Set()
  for (const file of files) {
    const body = readFileSync(sources.get(file))
    hash.update(file).update(body)
    // Every page's Google Fonts are fetched at install time, so text keeps
    // its typeface offline even before that page has been opened.
    if (file.endsWith('.html')) {
      for (const m of body.toString('utf8').matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/g)) {
        fontSheets.add(m[1].replace(/&amp;/g, '&'))
      }
    }
  }
  const version = hash.digest('hex').slice(0, 12)
  const urls = files.map((file) => '/' + encodeURI(file))
  const link = offline || { href: '/', label: `Open ${name}` }
  const offlineHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="${esc(background)}"><title>Offline – ${esc(name)}</title>
<style>html,body{height:100%;margin:0;background:${esc(background)};color:#18201C;font-family:'IBM Plex Sans',system-ui,-apple-system,sans-serif}
main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1rem;padding:2rem;text-align:center;box-sizing:border-box}
h1{font-weight:500;font-size:1.3rem;margin:0}p{margin:0;color:#4B544E;font-size:.9rem;max-width:22rem;line-height:1.5}
a{color:#F4F1EA;background:#2E6A55;padding:.7rem 1.3rem;border-radius:999px;text-decoration:none;font-weight:500;font-size:.9rem}</style></head>
<body><main><h1>You're offline</h1><p>${esc(link.text || `This page needs a connection. The rest of ${name} still works.`)}</p>
<a href="${esc(link.href)}">${esc(link.label)}</a></main></body></html>`

  const sw = template
    .replace('__MAQSID_APP__', () => JSON.stringify(id))
    .replace('__MAQSID_VERSION__', () => JSON.stringify(version))
    .replace('__MAQSID_PRECACHE__', () => JSON.stringify(urls, null, 2))
    .replace('__MAQSID_FONT_SHEETS__', () => JSON.stringify([...fontSheets], null, 2))
    .replace('__MAQSID_FALLBACKS__', () => JSON.stringify(fallbacks))
    .replace('__MAQSID_OFFLINE_HTML__', () => JSON.stringify(offlineHtml))
  writeFileSync(join(outDir, 'sw.js'), sw)
  return { version, urls, fontSheets: [...fontSheets] }
}

/** Vite plugin: writes dist/sw.js after the build (see buildServiceWorker). */
export function maqsidServiceWorker(options) {
  let publicDir = ''
  return {
    name: 'maqsid-service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir
    },
    writeBundle(output, bundle) {
      const { version, urls, fontSheets } = buildServiceWorker(Object.keys(bundle), output.dir, publicDir, options)
      console.log(`\nsw.js (${options.id}): version ${version}, ${urls.length} files precached, ${fontSheets.length} font sheets`)
    },
  }
}
