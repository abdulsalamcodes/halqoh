// Draws the promotional fliers into ~/Downloads/maqsid-fliers (4K PNG, 3240 ×
// 4050): one for each app and one for Maqsid. They are not kept in the repo. The phone screens are captured from the real builds, so
// run `npm run build` first. Usage: npm run fliers [-- halqah planner …]
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import qrcode from 'qrcode-generator'
import { APPS, BRAND, ICONS, appUrl } from '../packages/shared/src/apps.js'
import { openChrome, wait } from './chrome.mjs'

const root = resolve(import.meta.dirname, '..')
const out = join(homedir(), 'Downloads', 'maqsid-fliers')
const only = process.argv.slice(2)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' }
function serve(dir) {
  const s = createServer((req, res) => {
    let f = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html')
    if (!existsSync(f) || f.endsWith('sw.js')) { res.writeHead(404).end(); return }
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' }).end(readFileSync(f))
  })
  return new Promise(r => s.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() })))
}
const key = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const log = (days, v) => Object.fromEntries(Array.from({ length: days }, (_, i) => [key(i + 1), v]))
const set = (k, v) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(JSON.stringify(v))});`
// Example progress, so the screens show the apps in use.
const SCREENS = {
  halqah: {},
  adhkaar: { after: `[...document.querySelectorAll('.seg button')][0].click()` },
  planner: { seed: set('halqah_planner_v1', { id: 'flier', name: 'Ramadan', start: key(9), days: 30,
    goals: [{ id: 'q', kind: 'quran', title: '', times: 1, total: 604, unit: 'pages' }, { id: 't', kind: 'habit', title: 'Tahajjud', perDay: 1 }, { id: 's', kind: 'habit', title: 'Sadaqah', perDay: 1 }],
    log: { q: log(9, 21), t: log(9, 1), s: { ...log(9, 1), [key(0)]: 1 } } }) },
}

const uri = buf => `data:image/png;base64,${buf.toString('base64')}`
const icon = (id, size, color) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[id].map(d => `<path d="${d}"/>`).join('')}</svg>`
const star = (size, color, hole) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}">${ICONS.home.map(d => `<path d="${d}"/>`).join('')}<circle cx="12" cy="12" r="1.8" fill="${hole}"/></svg>`
function qr(url) {
  const q = qrcode(0, 'M')
  q.addData(url)
  q.make()
  return `<div class="qr">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>`
}
const dial = (n, size) => `<svg width="${size}" height="${size}" viewBox="-100 -100 200 200">${Array.from({ length: 40 }, (_, i) =>
  `<line y1="-94" y2="${(i + 1) % 10 ? -82 : -76}" transform="rotate(${i * 9 + 4.5})" stroke="${i < n ? '#F4F1EA' : 'rgba(244,241,234,.28)'}" stroke-width="3.4" stroke-linecap="round"/>`).join('')}</svg>`
const phone = shot => `<div class="phone"><img src="${shot}" alt=""></div>`
const points = list => `<ul class="points">${list.map(t => `<li>${t}</li>`).join('')}</ul>`

const FLIERS = {
  maqsid: () => ({
    host: 'home', ground: 'dark',
    body: `
      <p class="aim" lang="ar" dir="rtl">الجنة هي مقصدنا</p>
      <h1>Jannah is our aim.</h1>
      <p class="lead">Free apps to help you on the path, a little every day.</p>
      <ul class="apps">
        ${[['halqah', 'Find a class to learn in'], ['adhkaar', 'Morning and evening adhkaar'], ['planner', 'Plan your ibadah'], ['tikrar', 'Memorise the Quran']]
          .map(([id, does]) => `<li>${icon(id, 50, '#F4F1EA')}<b>${APPS.find(a => a.id === id).name}</b><span>${does}</span></li>`).join('')}
      </ul>`,
    css: `
      .aim{font:500 132px/1.35 'IBM Plex Sans Arabic';color:#E3C68C;text-align:left;margin-top:44px;white-space:nowrap}
      h1{margin-top:22px}
      .apps{list-style:none;margin-top:52px;border-top:2px solid rgba(244,241,234,.25)}
      .apps li{display:grid;grid-template-columns:78px 230px 1fr;align-items:center;height:98px;border-bottom:2px solid rgba(244,241,234,.14);font-size:34px}
      .apps b{font-weight:600;font-size:40px}.apps span{color:#D3DED6}`,
  }),
  halqah: shot => ({
    host: 'halqah', ground: 'paper',
    body: `<h1>Find your next<br>halqah.</h1>
      <p class="lead">Regular Islamic classes, online and in person, all in one place.</p>
      <div class="split">${points(['See the day, time and language', 'Search by topic or teacher', 'Open the join link', 'Share a class with friends'])}${phone(shot)}</div>`,
  }),
  adhkaar: shot => ({
    host: 'adhkaar', ground: 'dawn',
    body: `<h1>Begin and end your<br>day with adhkaar.</h1>
      <p class="lead">Arabic, transliteration and meaning, with a counter for each one.</p>
      <div class="sun"></div><div class="middle">${phone(shot)}</div>`,
    css: `
      .sun{position:absolute;left:50%;bottom:-130px;width:900px;height:900px;margin-left:-450px;border-radius:50%;background:#E9BE73}
      .middle{position:absolute;left:0;right:0;top:560px;display:grid;justify-content:center}
      .phone{width:510px}`,
  }),
  planner: shot => ({
    host: 'planner', ground: 'sage',
    body: `<h1>Ramadan is coming.<br>Plan for it now.</h1>
      <p class="lead">Set a goal, like finishing the Quran. Planner splits it into a portion for each day.</p>
      <div class="split flip">${phone(shot)}${points(['Quran, books and daily habits', 'Miss a day and your portions adjust', 'Print it or share it', 'Use it all year too'])}</div>`,
  }),
  tikrar: () => ({
    host: 'tikrar', ground: 'dark',
    body: `<h1>Memorise the Quran<br>by repetition.</h1>
      <p class="lead">Perfect a portion, then recite it 40 times. Tikrar keeps count and tells you what to revise each day.</p>
      <div class="dial">${dial(27, 500)}<p><b>27</b><span>of 40</span></p></div>
      <div class="three"><p><b>New</b>40 times</p><p><b>Rabt</b>Linked daily</p><p><b>Muraja’ah</b>Every six days</p></div>`,
    css: `
      .dial{position:absolute;left:72px;top:590px;width:500px;height:500px;display:grid;place-items:center}
      .dial>*{grid-area:1/1}
      .dial p{text-align:center;display:grid}.dial b{font-weight:300;font-size:184px;line-height:1;letter-spacing:-7px}.dial span{font-size:34px;color:#D3DED6}
      .three{position:absolute;left:670px;right:72px;top:634px;display:grid;gap:44px;font-size:32px;color:#D3DED6}
      .three b{display:block;font-weight:600;font-size:44px;color:#E3C68C}`,
  }),
}

function html({ host, ground, body, css = '' }) {
  const url = appUrl(host, '/', false)
  const app = APPS.find(a => a.id === host)
  const dark = ground === 'dark'
  const mark = app
    ? `<span class="tile">${icon(host, 38, dark ? '#1F4D3D' : '#F4F1EA')}</span><b>${app.name}</b><i lang="ar">${app.ar}</i>`
    : `${star(56, '#F4F1EA', '#1F4D3D')}<b>${BRAND.name}</b><i lang="ar">${BRAND.ar}</i>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600&family=IBM+Plex+Sans+Arabic:wght@400;500&display=block" rel="stylesheet"><style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{position:relative;width:1080px;height:1350px;overflow:hidden;padding:64px 72px;font-family:'IBM Plex Sans';color:#18201C;background:#F4F1EA}
    body.sage{background:#D5E2D9}
    body.dawn{background:#F6E6C8}
    body.dark{background:#1F4D3D;color:#F4F1EA}
    header{display:flex;align-items:center;gap:18px;font-size:42px}
    header b{font-weight:600}header i{font:400 38px 'IBM Plex Sans Arabic';color:#4B544E}
    .dark header i{color:#D3DED6}
    header em{margin-left:auto;font-style:normal;font-size:28px;color:#4B544E}
    .tile{width:64px;height:64px;border-radius:16px;background:#2E6A55;display:grid;place-items:center}
    .dark .tile{background:#F4F1EA}.dark header em{color:#D3DED6}
    h1{font-weight:300;font-size:100px;line-height:1.06;letter-spacing:-3.5px;margin-top:62px}
    .lead{font-size:38px;line-height:1.36;color:#38423C;margin-top:26px;max-width:936px;text-wrap:balance}
    .dark .lead{color:#D3DED6}
    .split{position:absolute;left:72px;right:72px;top:588px;display:grid;grid-template-columns:1fr 470px;gap:52px}
    .split.flip{grid-template-columns:470px 1fr}
    .points{list-style:none;padding-top:26px}
    .points li{font-size:35px;line-height:1.28;font-weight:500;padding:24px 0;border-bottom:2px solid rgba(24,32,28,.16)}
    .phone{height:900px;border:12px solid #18201C;border-radius:58px;overflow:hidden;background:#18201C}
    .phone img{width:100%;display:block;border-radius:46px 46px 0 0}
    footer{position:absolute;left:0;right:0;bottom:0;height:226px;padding:0 72px;display:flex;align-items:center;justify-content:space-between;background:#2E6A55;color:#F4F1EA}
    .dark footer{background:#F4F1EA;color:#18201C}
    footer b{display:block;font-weight:600;font-size:54px;letter-spacing:-1px}
    footer span{display:block;font-size:30px;margin-top:6px}
    .qr{width:174px;height:174px;padding:14px;border-radius:14px;background:#fff}.qr svg{display:block;width:100%;height:100%}
    ${css}
  </style></head><body class="${ground}">
    <header>${mark}<em>${app ? `by ${BRAND.name}` : ''}</em></header>
    ${body}
    <footer><div><b>${new URL(url).host}</b><span>Free. No sign-up. No ads. Opens in your browser.</span></div>${qr(url)}</footer>
  </body></html>`
}

const ids = Object.keys(FLIERS).filter(id => !only.length || only.includes(id))
mkdirSync(out, { recursive: true })
const chrome = await openChrome()
try {
  await Promise.all(ids.map(async id => {
    let shot
    if (FLIERS[id].length) {
      const { seed, after } = SCREENS[id]
      const s = await serve(join(root, 'apps', id, 'dist'))
      const p = await chrome.page({ width: 390, height: 844, scale: 4, mobile: true })
      await p.goto(s.url)
      if (seed) { await p.run(seed); await p.goto(s.url + '?') }
      if (after) await p.run(after)
      await p.run(`document.head.insertAdjacentHTML('beforeend', '<style>.maqsid-fab{display:none!important}</style>')`)
      await wait(900) // let entrance animations finish
      shot = uri(await p.png())
      s.close()
    }
    const page = await chrome.page({ width: 1080, height: 1350, scale: 3 })
    await page.write(html(FLIERS[id](shot)))
    await page.png(join(out, `${id}-flier.png`))
    console.log('✓', join(out, `${id}-flier.png`))
  }))
} finally { await chrome.close() }
