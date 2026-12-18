// Posters for sharing: one for a single session, one for a teacher with all
// their classes. Drawn on a canvas in the Maqsid paper-and-ink style, with the
// Halqah mark and a QR code that opens the session or teacher page.
// 1080 × 1350 (4:5) suits WhatsApp, Instagram and printing.
import qrcode from 'qrcode-generator'
import { ICONS } from '@maqsid/shared/apps.js'
import { dayPhrase, timeRange, modeLabel, capital, categoryName, plainName } from './links.js'
import { isRamadanOnly } from './sessions.js'

const W = 1080, H = 1350, M = 84
const C = {
  paper: '#F4F1EA', raised: '#FBFAF6', ink: '#18201C', ink2: '#4B544E', ink3: '#858C86',
  line: 'rgba(24, 32, 28, 0.12)', accent: '#2E6A55', deep: '#1F4D3D', soft: '#DFE9E2',
}
const SANS = '"IBM Plex Sans", "IBM Plex Sans Arabic", system-ui, sans-serif'
const MONO = '"IBM Plex Mono", ui-monospace, monospace'
const FOOTER = 236

async function fontsReady() {
  if (!document.fonts?.load) return
  await Promise.allSettled([
    ...['400', '500', '600'].map(w => document.fonts.load(`${w} 40px "IBM Plex Sans"`)),
    document.fonts.load('500 40px "IBM Plex Sans Arabic"', 'حلقة'),
    document.fonts.load('400 30px "IBM Plex Mono"'),
  ])
}

function canvas() {
  const el = document.createElement('canvas')
  el.width = W; el.height = H
  const ctx = el.getContext('2d')
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = C.paper
  ctx.fillRect(0, 0, W, H)
  // A soft pine wash in the top corner, like the app.
  const g = ctx.createRadialGradient(120, 60, 0, 120, 60, 760)
  g.addColorStop(0, 'rgba(46, 106, 85, 0.10)')
  g.addColorStop(1, 'rgba(46, 106, 85, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  return { el, ctx }
}

const font = (ctx, size, weight = 400, family = SANS) => { ctx.font = `${weight} ${size}px ${family}` }

function round(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h)
}

/** Split text into lines that fit `width`; the last allowed line ends with "…". */
function wrap(ctx, text, width, maxLines = Infinity) {
  const words = String(text).trim().split(/\s+/)
  const lines = []
  let line = ''
  for (let word of words) {
    while (ctx.measureText(word).width > width) {           // a word wider than the line
      let cut = word.length - 1
      while (cut > 1 && ctx.measureText(word.slice(0, cut)).width > width) cut--
      if (line) { lines.push(line); line = '' }
      lines.push(word.slice(0, cut)); word = word.slice(cut)
    }
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= width) line = next
    else { lines.push(line); line = word }
  }
  if (line) lines.push(line)
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines)
    let last = kept.at(-1)
    while (last && ctx.measureText(last + '…').width > width) last = last.slice(0, -1).trimEnd()
    kept[maxLines - 1] = last + '…'
    return kept
  }
  return lines
}

function drawLines(ctx, lines, x, y, lineHeight) {
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight))
  return y + (lines.length - 1) * lineHeight
}

/** Largest size (from `sizes`) at which the text fits in `maxLines`. */
function fit(ctx, text, width, maxLines, sizes, weight) {
  for (const size of sizes) {
    font(ctx, size, weight)
    const lines = wrap(ctx, text, width, Infinity)
    if (lines.length <= maxLines) return { size, lines }
  }
  const size = sizes.at(-1)
  font(ctx, size, weight)
  return { size, lines: wrap(ctx, text, width, maxLines) }
}

function header(ctx, tag) {
  // Halqah mark: pine tile with the headphones icon.
  round(ctx, M, M, 76, 76, 20)
  ctx.fillStyle = C.accent
  ctx.fill()
  ctx.save()
  ctx.translate(M + 14, M + 14)
  ctx.scale(2, 2)
  ctx.strokeStyle = C.paper
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const d of ICONS.halqah) ctx.stroke(new Path2D(d))
  ctx.restore()

  ctx.fillStyle = C.ink
  font(ctx, 36, 600)
  ctx.fillText('Halqah', M + 100, M + 36)
  const w = ctx.measureText('Halqah').width
  ctx.fillStyle = C.accent
  font(ctx, 30, 500)
  ctx.fillText('حلقة', M + 112 + w, M + 36)
  ctx.fillStyle = C.ink3
  font(ctx, 22, 400)
  ctx.fillText('Islamic knowledge circles · by Maqsid', M + 100, M + 70)

  if (tag) {
    font(ctx, 20, 600)
    const text = tag.toUpperCase()
    const tw = ctx.measureText(text).width + 40
    round(ctx, W - M - tw, M + 16, tw, 44, 22)
    ctx.fillStyle = C.soft
    ctx.fill()
    ctx.fillStyle = C.deep
    ctx.fillText(text, W - M - tw + 20, M + 45)
  }
}

function footer(ctx, url, line1, line2) {
  const top = H - FOOTER
  ctx.fillStyle = C.accent
  ctx.fillRect(0, top, W, FOOTER)

  // QR code on a paper tile.
  const box = 172, pad = 12
  const x = W - M - box, y = top + (FOOTER - box) / 2
  round(ctx, x, y, box, box, 18)
  ctx.fillStyle = C.paper
  ctx.fill()
  const qr = qrcode(0, 'M')
  qr.addData(url)
  qr.make()
  const n = qr.getModuleCount()
  const cell = (box - pad * 2) / n
  ctx.fillStyle = C.ink
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (qr.isDark(r, c)) ctx.fillRect(x + pad + c * cell, y + pad + r * cell, Math.ceil(cell), Math.ceil(cell))

  const textW = x - M - 40
  ctx.fillStyle = C.paper
  ctx.fillText(fit(ctx, line1, textW, 1, [30, 27, 24], 600).lines[0], M, top + 78)
  ctx.fillStyle = C.soft
  ctx.fillText(fit(ctx, line2, textW, 1, [26, 23, 20], 400).lines[0], M, top + 118)
  font(ctx, 26, 500, MONO)
  ctx.fillStyle = C.paper
  ctx.fillText(new URL(url).host, M, top + 178)
}

const kicker = (s) => (isRamadanOnly(s) ? 'Ramadan class' : (s.schedule?.recurring?.days || []).length === 7 ? 'Daily class' : 'Weekly class')
const hasSummary = (s) => s.summary && !/^no description$/i.test(s.summary.trim())

function toBlob(el) {
  return new Promise((resolve, reject) => el.toBlob(b => (b ? resolve(b) : reject(new Error('Could not draw the poster'))), 'image/png'))
}

/** Poster for one session. */
export async function sessionPoster(s, url) {
  await fontsReady()
  const { el, ctx } = canvas()
  const r = s.schedule?.recurring || {}
  const width = W - 2 * M
  header(ctx, categoryName(s.category))

  let y = 262
  ctx.fillStyle = C.accent
  font(ctx, 24, 600)
  ctx.fillText(kicker(s).toUpperCase(), M, y)

  const title = fit(ctx, s.title, width, 4, [78, 68, 60, 54], 600)
  ctx.fillStyle = C.ink
  y = drawLines(ctx, title.lines, M, y + title.size + 14, Math.round(title.size * 1.14))

  ctx.fillStyle = C.accent
  font(ctx, 38, 500)
  y = drawLines(ctx, wrap(ctx, s.lecturer, width, 2), M, y + 70, 48)

  // Details card: when, time, where, language.
  const cardY = y + 52, cardH = 272
  round(ctx, M, cardY, width, cardH, 32)
  ctx.fillStyle = C.raised
  ctx.fill()
  ctx.strokeStyle = C.line
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(M + width / 2, cardY + 36); ctx.lineTo(M + width / 2, cardY + cardH - 36)
  ctx.moveTo(M + 40, cardY + cardH / 2); ctx.lineTo(M + width - 40, cardY + cardH / 2)
  ctx.stroke()
  const cells = [
    ['When', dayPhrase(r.days) + (isRamadanOnly(s) ? ', Ramadan' : '')],
    ['Time (WAT)', timeRange(r.start_time, r.end_time) || '—'],
    ['Where', modeLabel(s.schedule?.mode)],
    ['Language', capital(s.language) || '—'],
  ]
  cells.forEach(([label, value], i) => {
    const cx = M + 44 + (i % 2) * (width / 2), cy = cardY + 66 + Math.floor(i / 2) * (cardH / 2)
    ctx.fillStyle = C.ink3
    font(ctx, 20, 600)
    ctx.fillText(label.toUpperCase(), cx, cy)
    ctx.fillStyle = C.ink
    const v = fit(ctx, value, width / 2 - 80, 1, [36, 32, 28, 24], 500)
    ctx.fillText(v.lines[0], cx, cy + 50)
  })

  // A few lines of the description, if there is room.
  const room = H - FOOTER - 56 - (cardY + cardH + 64)
  if (hasSummary(s) && room > 40) {
    ctx.fillStyle = C.ink2
    font(ctx, 26, 400)
    drawLines(ctx, wrap(ctx, s.summary.replace(/\s+/g, ' '), width, Math.min(3, Math.floor(room / 38) + 1)), M, cardY + cardH + 64, 38)
  }

  footer(ctx, url, 'Scan for the join link', 'Reminders, and more classes like this')
  return toBlob(el)
}

/** Poster for a teacher with all their classes. */
export async function teacherPoster(name, sessions, url) {
  await fontsReady()
  const { el, ctx } = canvas()
  const width = W - 2 * M
  header(ctx, 'Teacher')

  let y = 262
  ctx.fillStyle = C.accent
  font(ctx, 24, 600)
  ctx.fillText('CLASSES WITH', M, y)
  const nm = fit(ctx, name, width, 2, [64, 56, 50, 44], 600)
  ctx.fillStyle = C.ink
  y = drawLines(ctx, nm.lines, M, y + nm.size + 12, Math.round(nm.size * 1.14))
  const langs = [...new Set(sessions.map(s => capital(s.language)).filter(Boolean))].join(', ')
  ctx.fillStyle = C.ink3
  font(ctx, 28, 400)
  ctx.fillText(`${sessions.length} ${sessions.length === 1 ? 'class' : 'classes'}${langs ? ` · ${langs}` : ''}`, M, y + 52)

  // Rows: day and time, then the title, then where and the language.
  const top = y + 92, bottom = H - FOOTER - 44, avail = bottom - top, gap = 14
  const layout = (k) => {
    const pad = 26 * k, tw = width - pad * 2
    return sessions.map(s => {
      const r = s.schedule?.recurring || {}
      font(ctx, Math.round(32 * k), 500)
      const title = wrap(ctx, s.title, tw, 2)
      const h = pad * 2 + 30 * k + title.length * 40 * k + 32 * k
      return { s, r, title, h, k, pad }
    })
  }
  let rows, total
  for (const k of [1.25, 1.12, 1, 0.9, 0.82, 0.75]) {
    rows = layout(k)
    total = rows.reduce((a, b) => a + b.h + gap, -gap)
    if (total <= avail) break
  }
  let more = 0
  if (total > avail) {
    while (rows.length > 1 && total > avail - 50) {
      total -= rows.pop().h + gap
      more++
    }
  }

  // With only a few classes, centre them in the space.
  let ry = top + Math.max(0, (avail - total - (more ? 50 : 0)) / 2.6)
  for (const { s, r, title, h, k, pad } of rows) {
    round(ctx, M, ry, width, h, 24 * k)
    ctx.fillStyle = C.raised
    ctx.fill()
    ctx.strokeStyle = C.line
    ctx.lineWidth = 2
    ctx.stroke()
    const tx = M + pad
    let ty = ry + pad + 24 * k
    font(ctx, Math.round(24 * k), 600)
    const when = (dayPhrase(r.days, true) || '—').toUpperCase()
    ctx.fillStyle = C.deep
    ctx.fillText(when, tx, ty)
    const ww = ctx.measureText(when).width
    font(ctx, Math.round(24 * k), 400)
    ctx.fillStyle = C.ink2
    ctx.fillText(`  ·  ${timeRange(r.start_time, r.end_time)}`, tx + ww, ty)

    ctx.fillStyle = C.ink
    font(ctx, Math.round(32 * k), 500)
    ty = drawLines(ctx, title, tx, ty + 44 * k, 40 * k)
    ctx.fillStyle = C.ink3
    font(ctx, Math.round(22 * k), 400)
    ctx.fillText([modeLabel(s.schedule?.mode), capital(s.language), isRamadanOnly(s) && 'Ramadan only'].filter(Boolean).join(' · '), tx, ty + 34 * k)
    ry += h + gap
  }
  if (more) {
    ctx.fillStyle = C.accent
    font(ctx, 26, 500)
    ctx.fillText(`+ ${more} more ${more === 1 ? 'class' : 'classes'} on Halqah`, M, ry + 26)
  }

  footer(ctx, url, `Scan for ${plainName(name).split(' ').slice(0, 3).join(' ')}’s classes`, 'Join links, reminders and new classes')
  return toBlob(el)
}
