// Writes one real page per teacher and per session at build time:
//   dist/teachers/<slug>/index.html   dist/sessions/<slug>/index.html
// Each is the Discover page with its own title, description and readable
// content, so a shared link shows a proper preview (WhatsApp, X, search).
// The app reads the address and opens that teacher or session.
// The pages are written after the bundle, so the service worker doesn't
// precache them; offline it falls back to the cached Discover page.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { regularSessions, isRamadanOnly } from '../src/lib/sessions.js'
import {
  SITE_URL, teacherPath, sessionPath, plainName, sessionLine, dayPhrase, timeRange, modeLabel, capital, categoryName,
} from '../src/lib/links.js'

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const clip = (s, n) => { s = s.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s }
const hasSummary = (s) => s.summary && !/^no description$/i.test(s.summary.trim())

export function teachersOf(list = regularSessions) {
  const map = new Map()
  for (const s of list) {
    if (!s.lecturer) continue
    map.set(s.lecturer, [...(map.get(s.lecturer) || []), s])
  }
  return [...map].map(([name, sessions]) => ({ name, sessions }))
}

/** Addresses of every share page, for the sitemap. */
export function sharePagePaths() {
  return [...teachersOf().map(t => teacherPath(t.name)), ...regularSessions.map(sessionPath)]
}

function setHead(html, { title, description, path }) {
  const url = SITE_URL + path
  const meta = (attr, key, value) => {
    const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`)
    html = html.replace(re, `$1${esc(value)}$2`)
  }
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
  html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
  meta('name', 'description', description)
  meta('property', 'og:url', url)
  meta('property', 'og:title', title)
  meta('property', 'og:description', description)
  meta('property', 'og:image:alt', title)
  meta('name', 'twitter:title', title)
  meta('name', 'twitter:description', description)
  return html
}

// The crawler-readable content has no <div>s, so the first </div> closes #app.
function setBody(html, body) {
  const out = html.replace(/(<div id="app" data-prerender>)[\s\S]*?(<\/div>)/, `$1${body}$2`)
  if (out === html) throw new Error('halqah-share-pages: #app[data-prerender] not found')
  return out
}

function sessionPage(base, s) {
  const r = s.schedule?.recurring || {}
  const ramadan = isRamadanOnly(s) ? ' (Ramadan only)' : ''
  const title = `${s.title} — ${plainName(s.lecturer)} · Halqah`
  const description = clip(`${sessionLine(s)}${ramadan}. ${hasSummary(s) ? s.summary.trim() : `A ${categoryName(s.category).toLowerCase()} class with ${s.lecturer}.`}`, 200)
  const body = `
    <p><a href="/">Halqah</a> · ${esc(categoryName(s.category))}</p>
    <h1>${esc(s.title)}</h1>
    <p>With <a href="${teacherPath(s.lecturer)}">${esc(s.lecturer)}</a></p>
    <ul>
      <li>When: ${esc(dayPhrase(r.days))}${esc(ramadan)}</li>
      <li>Time: ${esc(timeRange(r.start_time, r.end_time))} (Nigeria time)</li>
      <li>Where: ${esc(modeLabel(s.schedule?.mode))}</li>
      <li>Language: ${esc(capital(s.language))}</li>
    </ul>
    ${hasSummary(s) ? `<p>${esc(s.summary.trim())}</p>` : ''}`
  return setBody(setHead(base, { title, description, path: sessionPath(s) }), body)
}

function teacherPage(base, t) {
  const n = t.sessions.length
  const langs = [...new Set(t.sessions.map(s => capital(s.language)).filter(Boolean))].join(', ')
  const title = `${plainName(t.name)} — ${n} ${n === 1 ? 'class' : 'classes'} · Halqah`
  const description = clip(`Classes with ${t.name}${langs ? ` in ${langs}` : ''}: ${t.sessions.map(s => s.title.trim()).join('; ')}.`, 200)
  const body = `
    <p><a href="/">Halqah</a> · Teachers</p>
    <h1>${esc(t.name)}</h1>
    <p>${n} ${n === 1 ? 'class' : 'classes'}${langs ? ` · ${esc(langs)}` : ''}</p>
    <ul>${t.sessions.map(s => `
      <li><a href="${sessionPath(s)}">${esc(s.title)}</a> — ${esc(sessionLine(s))}${isRamadanOnly(s) ? ' (Ramadan only)' : ''}</li>`).join('')}
    </ul>`
  return setBody(setHead(base, { title, description, path: teacherPath(t.name) }), body)
}

export function halqahSharePages() {
  return {
    name: 'halqah-share-pages',
    apply: 'build',
    writeBundle(options, bundle) {
      const base = bundle['index.html']?.source
      if (typeof base !== 'string') throw new Error('halqah-share-pages: index.html not found in the bundle')
      const write = (path, html) => {
        const dir = join(options.dir, path)
        mkdirSync(dir, { recursive: true })
        writeFileSync(join(dir, 'index.html'), html)
      }
      const teachers = teachersOf()
      for (const t of teachers) write(teacherPath(t.name), teacherPage(base, t))
      for (const s of regularSessions) write(sessionPath(s), sessionPage(base, s))
      this.info?.(`share pages: ${teachers.length} teachers, ${regularSessions.length} sessions`)
    },
  }
}
