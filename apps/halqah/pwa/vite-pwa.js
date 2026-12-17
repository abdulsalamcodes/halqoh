// Halqah's installable-app (PWA) build pieces: iOS home-screen tags and
// launch screens in every page's <head>, and dist/sw.js built from
// pwa/sw.js with this build's file list and a version hash.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

// Files from public/ the installed app needs offline. The manifest and
// favicon.svg are build assets (from zadSite), so they're precached anyway.
const PUBLIC_PRECACHE = ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'maskable-512.png']

// Entry pages the service worker never caches (always loaded fresh).
const NO_CACHE_ENTRIES = ['admin']

// Site files crawlers read; no use offline.
const SKIP_FILES = /^(robots\.txt|sitemap\.xml|llms\.txt|og\.png)$/

// Pages whose Google Fonts are fetched at install time, so text keeps its
// typeface offline even before the page has been opened once.
const OFFLINE_FONT_PAGES = ['index.html']

function collect(path) {
  if (!existsSync(path)) return []
  if (!statSync(path).isDirectory()) return [path]
  return readdirSync(path).flatMap((name) => collect(join(path, name)))
}

// iOS launch screens from scripts/brand-images.mjs:
// [pixel width, pixel height, CSS device width, CSS device height, pixel ratio]
export const IOS_LAUNCH_SCREENS = [
  [1320, 2868, 440, 956, 3], [1206, 2622, 402, 874, 3], [1290, 2796, 430, 932, 3],
  [1179, 2556, 393, 852, 3], [1284, 2778, 428, 926, 3], [1170, 2532, 390, 844, 3],
  [1125, 2436, 375, 812, 3], [1242, 2688, 414, 896, 3], [828, 1792, 414, 896, 2],
  [1242, 2208, 414, 736, 3], [750, 1334, 375, 667, 2], [640, 1136, 320, 568, 2],
]

/** iOS home-screen tags and launch screens on every page except admin. */
export function halqahAppHead() {
  const link = (attrs) => ({ tag: 'link', attrs, injectTo: 'head' })
  const meta = (name, content) => ({ tag: 'meta', attrs: { name, content }, injectTo: 'head' })
  const tags = [
    meta('mobile-web-app-capable', 'yes'),
    meta('apple-mobile-web-app-capable', 'yes'),
    meta('apple-mobile-web-app-title', 'Halqah'),
    meta('apple-mobile-web-app-status-bar-style', 'default'),
    ...IOS_LAUNCH_SCREENS.map(([w, h, dw, dh, dpr]) => link({
      rel: 'apple-touch-startup-image',
      href: `/splash/launch-${w}x${h}.png`,
      media: `(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
    })),
    // Paint the paper background before any CSS loads, so there's no flash.
    { tag: 'style', children: 'html{background:#F4F1EA}', injectTo: 'head-prepend' },
  ]
  return {
    name: 'halqah-app-head',
    transformIndexHtml(html, ctx) {
      const page = (ctx.filename || ctx.path || '').split(/[\\/]/).pop()
      if (NO_CACHE_ENTRIES.some((name) => page === `${name}.html`)) return html
      return { html, tags }
    },
  }
}

export function halqahServiceWorker() {
  let publicDir = ''
  let root = process.cwd()

  return {
    name: 'halqah-service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir
      root = config.root
    },
    writeBundle(options, bundle) {
      const outDir = options.dir
      const skip = new Set(NO_CACHE_ENTRIES.map((name) => `${name}.html`))
      for (const item of Object.values(bundle)) {
        if (item.type === 'chunk' && item.isEntry && NO_CACHE_ENTRIES.includes(item.name)) {
          skip.add(item.fileName)
          item.viteMetadata?.importedCss?.forEach((file) => skip.add(file))
        }
      }

      // Map each served path to where its bytes are on disk right now.
      const sources = new Map()
      for (const file of Object.keys(bundle)) {
        if (!skip.has(file) && !file.endsWith('.map') && !SKIP_FILES.test(file)) sources.set(file, join(outDir, file))
      }
      if (publicDir) {
        for (const full of PUBLIC_PRECACHE.flatMap((p) => collect(resolve(publicDir, p)))) {
          sources.set(relative(publicDir, full).split(sep).join('/'), full)
        }
      }
      const files = [...sources.keys()].filter((file) => existsSync(sources.get(file))).sort()

      const template = readFileSync(resolve(root, 'pwa/sw.js'), 'utf8')
      const hash = createHash('sha256').update(template)
      const fontSheets = new Set()
      for (const file of files) {
        const body = readFileSync(sources.get(file))
        hash.update(file).update(body)
        if (OFFLINE_FONT_PAGES.includes(file)) {
          for (const m of body.toString('utf8').matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]+)"/g)) {
            fontSheets.add(m[1].replace(/&amp;/g, '&'))
          }
        }
      }
      const version = hash.digest('hex').slice(0, 12)
      const urls = files.map((file) => '/' + encodeURI(file))

      const sw = template
        .replace('__HALQOH_VERSION__', () => version)
        .replace('__HALQOH_PRECACHE__', () => JSON.stringify(urls, null, 2))
        .replace('__HALQOH_FONT_SHEETS__', () => JSON.stringify([...fontSheets], null, 2))
      writeFileSync(join(outDir, 'sw.js'), sw)
      console.log(`\nsw.js: version ${version}, ${urls.length} files precached`)
    },
  }
}
