import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

// Files from public/ that the installed app needs offline. Everything else in
// public/ (old marketing images, launch screens, sitemap) stays out of the
// precache so the first install stays small.
const PUBLIC_PRECACHE = [
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.ico',
  'favicon-32.png',
  'icons',
  'images/Halqoh Logo.png',
]

// Entry pages the service worker never caches (always loaded fresh).
const NO_CACHE_ENTRIES = ['admin']

// Pages whose Google Fonts are fetched at install time, so they look right
// offline even before they've been opened once. Adhkaar needs its Arabic font.
const OFFLINE_FONT_PAGES = ['adhkaar.html']

function collect(path) {
  if (!existsSync(path)) return []
  if (!statSync(path).isDirectory()) return [path]
  return readdirSync(path).flatMap((name) => collect(join(path, name)))
}

// iOS launch screens from scripts/generate-icons.py:
// [pixel width, pixel height, CSS device width, CSS device height, pixel ratio]
const IOS_LAUNCH_SCREENS = [
  [1320, 2868, 440, 956, 3], [1206, 2622, 402, 874, 3], [1290, 2796, 430, 932, 3],
  [1179, 2556, 393, 852, 3], [1284, 2778, 428, 926, 3], [1170, 2532, 390, 844, 3],
  [1125, 2436, 375, 812, 3], [1242, 2688, 414, 896, 3], [828, 1792, 414, 896, 2],
  [1242, 2208, 414, 736, 3], [750, 1334, 375, 667, 2], [640, 1136, 320, 568, 2],
]

/**
 * Adds the install and app-feel tags to every page's <head> (except admin):
 * manifest, icons, and the iOS home-screen tags and launch screens.
 */
function halqohAppHead() {
  const link = (attrs) => ({ tag: 'link', attrs, injectTo: 'head' })
  const meta = (name, content) => ({ tag: 'meta', attrs: { name, content }, injectTo: 'head' })
  const tags = [
    link({ rel: 'manifest', href: '/manifest.webmanifest' }),
    link({ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }),
    link({ rel: 'icon', href: '/favicon-32.png', type: 'image/png', sizes: '32x32' }),
    link({ rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' }),
    meta('mobile-web-app-capable', 'yes'),
    meta('apple-mobile-web-app-capable', 'yes'),
    meta('apple-mobile-web-app-title', 'Halqoh'),
    meta('apple-mobile-web-app-status-bar-style', 'black'),
    ...IOS_LAUNCH_SCREENS.map(([w, h, dw, dh, dpr]) => link({
      rel: 'apple-touch-startup-image',
      href: `/splash/launch-${w}x${h}.png`,
      media: `(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
    })),
    // Paint the app background before any CSS loads, so there's no white flash.
    { tag: 'style', children: 'html{background:#07101C}', injectTo: 'head-prepend' },
  ]

  return {
    name: 'halqoh-app-head',
    transformIndexHtml(html, ctx) {
      // ctx.filename is set in builds, ctx.path in the dev server.
      const page = (ctx.filename || ctx.path || '').split(/[\\/]/).pop()
      if (NO_CACHE_ENTRIES.some((name) => page === `${name}.html`)) return html
      return { html, tags }
    },
  }
}

/**
 * Writes dist/sw.js from pwa/sw.js, filling in this build's file list and a
 * version hash, so every deploy gets its own cache and a clean update.
 */
function halqohServiceWorker() {
  let publicDir = ''
  let root = process.cwd()

  return {
    name: 'halqoh-service-worker',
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
        if (!skip.has(file) && !file.endsWith('.map')) sources.set(file, join(outDir, file))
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

export default defineConfig({
  plugins: [
    svelte(),
    halqohAppHead(),
    halqohServiceWorker(),
  ],
  base: '/',
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        mysessions: 'mysessions.html',
        about: 'about.html',
        admin: 'admin.html',
        calendar: 'calendar.html',
        adhkaar: 'adhkaar.html',
      },
    },
  },
})
