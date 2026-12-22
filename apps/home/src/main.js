import '@maqsid/shared/maqsid.css'
import './home.css'
import { enableOffline } from '@maqsid/shared/offline.js'

const now = new Date()

// Today, in both calendars: "Thu 17 Dec · 7 Rajab 1448"
try {
  const greg = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' })
      .formatToParts(now).map(p => [p.type, p.value]))
  const hijri = `${parts.day} ${parts.month} ${parts.year}`
  document.getElementById('today').textContent = `${greg} · ${hijri}`
} catch {}

const row = id => document.querySelector(`.row[data-app="${CSS.escape(id)}"]`)
const flag = (id, text) => {
  const r = row(id)
  if (!r) return
  r.classList.add('flagged')
  r.querySelector('.row-flag').textContent = text
}

// Point to what fits this moment, then to where they were last.
const h = now.getHours()
if (h >= 4 && h < 11) flag('adhkaar', 'Morning')
else if (h >= 15 && h < 20) flag('adhkaar', 'Evening')

const KEY = 'maqsid_last_app'
try {
  // Read the old key too, from before the Zad → Maqsid rename.
  const last = localStorage.getItem(KEY) || localStorage.getItem('zad_last_app')
  if (last && !row(last)?.classList.contains('flagged')) flag(last, 'Last used')
} catch {}

document.querySelectorAll('.row').forEach(a =>
  a.addEventListener('click', () => { try { localStorage.setItem(KEY, a.dataset.app) } catch {} })
)

enableOffline('Maqsid')
