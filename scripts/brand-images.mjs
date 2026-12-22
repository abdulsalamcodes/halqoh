// Draws each app's social card (og.png, 1200×630) and icons
// (apple-touch-icon.png 180, icon-512.png) into apps/<id>/public/.
// Needs Google Chrome. Run: npm run images
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { APPS, BRAND, ICONS, appUrl } from '../packages/shared/src/apps.js'
import { faviconSvg, LIGHT } from '../packages/shared/vite.js'
import { IOS_LAUNCH_SCREENS } from '../packages/shared/pwa/vite-pwa.js'

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
if (!existsSync(CHROME)) { console.error('Chrome not found; set CHROME=/path/to/chrome'); process.exit(1) }

const tmp = mkdtempSync(join(tmpdir(), 'maqsid-img-'))
const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500&family=Sora:wght@400;500&family=Amiri:wght@700&display=block" rel="stylesheet">`

function shot(html, out, w, h) {
  const file = join(tmp, `p${Math.random().toString(36).slice(2)}.html`)
  writeFileSync(file, html)
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${w},${h}`, '--virtual-time-budget=6000', `--screenshot=${out}`, `file://${file}`,
  ], { stdio: 'ignore' })
  console.log('✓', out.replace(process.cwd() + '/', ''))
}

const iconSvg = (paths, color, size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths.map(d => `<path d="${d}"/>`).join('')}</svg>`

// Paper & Ink social card (apps already on the light system)
function ogLightHtml(id) {
  const home = id === 'home'
  const a = home ? null : APPS.find(x => x.id === id)
  const host = appUrl(id, '/', false).replace(/^https:\/\//, '').replace(/\/$/, '')
  const list = home
    ? APPS.map((x, i) => `<li><b>0${i + 1}</b>${x.name}<i>${x.ar}</i></li>`).join('')
    : ''
  return `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,300;0,500;0,600;1,300&family=IBM+Plex+Sans+Arabic:wght@400&family=IBM+Plex+Mono:wght@400&display=block" rel="stylesheet"><style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{width:1200px;height:630px;overflow:hidden;background:#F4F1EA;color:#18201C;font-family:'IBM Plex Sans',sans-serif;padding:72px 84px;display:flex;flex-direction:column}
    .top{display:flex;justify-content:space-between;align-items:center}
    .brand{display:flex;align-items:center;gap:14px;font-weight:600;font-size:34px}
    .brand i{font-style:normal;font-family:'IBM Plex Sans Arabic';font-weight:400;color:#858C86}
    .host{font-family:'IBM Plex Mono';font-size:22px;letter-spacing:.04em;text-transform:uppercase;color:#858C86}
    h1{font-weight:300;font-size:92px;line-height:1.04;letter-spacing:-3px;margin-top:64px}
    h1 span{font-style:italic;color:#2E6A55}
    ul{list-style:none;display:flex;gap:56px;margin-top:auto;border-top:2px solid rgba(24,32,28,.18);padding-top:28px}
    li{font-size:32px;font-weight:500;display:flex;align-items:baseline;gap:14px}
    li b{font-family:'IBM Plex Mono';font-weight:400;font-size:20px;color:#858C86}
    li i{font-style:normal;font-family:'IBM Plex Sans Arabic';font-weight:400;font-size:26px;color:#858C86}
  </style></head><body>
    <div class="top"><div class="brand"><svg width="40" height="40" viewBox="0 0 24 24" fill="#2E6A55">${ICONS.home.map(d => `<path d="${d}"/>`).join('')}<circle cx="12" cy="12" r="1.8" fill="#F4F1EA"/></svg>${home ? 'Maqsid' : a.name}<i>${home ? 'مقصد' : a.ar}</i></div><div class="host">${host}</div></div>
    <h1>${home ? 'Small apps for<br>a Muslim’s <span>day.</span>' : a.tagline}</h1>
    <ul>${list || ['Free', 'No sign-up', 'No ads'].map(t => `<li>${t}</li>`).join('')}</ul>
  </body></html>`
}

function ogHtml(id) {
  if (LIGHT.has(id)) return ogLightHtml(id)
  const home = id === 'home'
  const a = home ? null : APPS.find(x => x.id === id)
  const color = home ? '#E0B860' : a.color
  const title = home ? BRAND.name : a.name
  const ar = home ? BRAND.ar : a.ar
  const line = home ? 'Small, free apps for a Muslim’s day.' : a.tagline
  const host = appUrl(id, '/', false).replace(/^https:\/\//, '').replace(/\/$/, '')
  const mark = home
    ? `<svg width="120" height="120" viewBox="0 0 24 24" fill="${color}">${ICONS.home.map(d => `<path d="${d}"/>`).join('')}<circle cx="12" cy="12" r="1.8" fill="#0C1827"/></svg>`
    : iconSvg(ICONS[a.icon], color, 92)
  const chips = home
    ? APPS.map(x => `<span style="--c:${x.color}">${x.name}</span>`).join('')
    : ['Free', 'No sign-up', 'No ads'].map(t => `<span style="--c:${color}">${t}</span>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>
    *{margin:0;box-sizing:border-box}
    body{width:1200px;height:630px;overflow:hidden;background:#07101C;color:#EDE5D8;font-family:Sora,sans-serif;position:relative}
    .glow{position:absolute;right:-180px;top:-220px;width:760px;height:760px;border-radius:50%;background:radial-gradient(circle,${color}55,transparent 65%)}
    .pat{position:absolute;inset:0;opacity:.6;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 24 24'%3E%3Cg fill='none' stroke='%23EDE5D8' stroke-opacity='.05' stroke-width='.6'%3E%3Cpath d='M12 3.5l8.5 8.5-8.5 8.5L3.5 12z'/%3E%3Cpath d='M6 6h12v12H6z'/%3E%3C/g%3E%3C/svg%3E")}
    .wrap{position:absolute;inset:0;padding:72px 80px;display:flex;flex-direction:column}
    .tile{width:150px;height:150px;border-radius:40px;display:grid;place-items:center;background:${color}22;box-shadow:inset 0 0 0 2px ${color}44}
    h1{font-family:Fraunces,serif;font-weight:500;font-size:112px;letter-spacing:-3px;line-height:1;margin-top:44px;display:flex;align-items:baseline;gap:28px}
    h1 em{font-style:normal;font-family:Amiri,serif;font-size:76px;color:${color}}
    p{font-size:38px;color:#EDE5D8bb;margin-top:18px}
    .foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center}
    .chips{display:flex;gap:12px}
    .chips span{padding:10px 20px;border-radius:999px;font-size:22px;font-weight:500;color:var(--c);background:color-mix(in srgb,var(--c) 14%,transparent)}
    .host{font-size:24px;color:#EDE5D877}
  </style></head><body><div class="glow"></div><div class="pat"></div><div class="wrap">
    <div class="tile">${mark}</div>
    <h1>${title}<em>${ar}</em></h1>
    <p>${line}</p>
    <div class="foot"><div class="chips">${chips}</div><div class="host">${host}</div></div>
  </div></body></html>`
}

// Maskable icon: same tile, art shrunk into the 80% safe zone.
const maskableHtml = (id, size) =>
  `<!doctype html><html><head><style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden;background:#2E6A55;display:grid;place-items:center}svg{display:block;width:${size * 0.8}px;height:${size * 0.8}px}</style></head><body>${faviconSvg(id, { rounded: false })}</body></html>`

// iOS launch screen: paper, the app's tile in the middle, its name below.
function splashHtml(id, w, h) {
  const a = APPS.find(x => x.id === id)
  const tile = Math.round(Math.min(w, h) * 0.22)
  return `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@500&display=block" rel="stylesheet"><style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden;background:#F4F1EA;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(tile * 0.28)}px;font-family:'IBM Plex Sans',sans-serif;color:#18201C}svg{display:block;width:${tile}px;height:${tile}px}p{font-size:${Math.round(tile * 0.26)}px;font-weight:500;letter-spacing:-.01em}</style></head><body>${faviconSvg(id)}<p>${a.name}</p></body></html>`
}

const iconHtml = (id, size) =>
  `<!doctype html><html><head><style>*{margin:0}body{width:${size}px;height:${size}px;overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${faviconSvg(id, { rounded: false })}</body></html>`

const only = process.argv.slice(2)
for (const id of ['home', ...APPS.map(a => a.id)].filter(id => !only.length || only.includes(id))) {
  const dir = resolve('apps', id, 'public')
  mkdirSync(dir, { recursive: true })
  shot(ogHtml(id), join(dir, 'og.png'), 1200, 630)
  shot(iconHtml(id, 180), join(dir, 'apple-touch-icon.png'), 180, 180)
  shot(iconHtml(id, 512), join(dir, 'icon-512.png'), 512, 512)
  shot(iconHtml(id, 192), join(dir, 'icon-192.png'), 192, 192)
  shot(maskableHtml(id, 512), join(dir, 'maskable-512.png'), 512, 512)
  // iOS launch screens; the app's <head> lists them once they exist.
  mkdirSync(join(dir, 'splash'), { recursive: true })
  for (const [w, h] of IOS_LAUNCH_SCREENS) shot(splashHtml(id, w, h), join(dir, 'splash', `launch-${w}x${h}.png`), w, h)
}
