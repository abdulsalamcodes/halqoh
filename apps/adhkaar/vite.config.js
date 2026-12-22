import { maqsidConfig, maqsidSite } from '@maqsid/shared/vite'
import { INTRO_QUOTES, getAdhkaar } from './src/adhkaar-data.js'

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

// Plain-HTML copy of the adhkaar for crawlers that don't run JavaScript.
function prerender() {
  const section = (session, title) => `
    <h2>${title}</h2>
    <ol>${getAdhkaar(session).map(it => `
      <li>
        ${it.title ? `<h3>${esc(it.title)}</h3>` : ''}
        <p lang="ar" dir="rtl">${esc(it.arabic)}</p>
        <p><em>${esc(it.translit)}</em></p>
        <p>${esc(it.meaning)}</p>
        <p>${it.count === 1 ? 'Once' : `${it.count} times`}${it.countNote ? ` (${esc(it.countNote)})` : ''}</p>
      </li>`).join('')}
    </ol>`
  return `
    <h1>Morning &amp; Evening Adhkaar</h1>
    <p>Read the morning and evening adhkaar in Arabic with transliteration and English meaning, with a tap counter for each dhikr. Free, no sign-up, works offline.</p>
    ${INTRO_QUOTES.map(q => `<blockquote><p>${esc(q.text)}</p><cite>${esc(q.by)}</cite></blockquote>`).join('')}
    ${section('morning', 'Morning adhkaar (after Fajr)')}
    ${section('evening', 'Evening adhkaar (after Asr)')}`
}

export default maqsidConfig({
  id: 'adhkaar',
  port: 5176,
  offline: true,
  plugins: [
    maqsidSite({
      id: 'adhkaar',
      prerender,
      jsonld: {
        featureList: ['Morning and evening adhkaar', 'Arabic, transliteration and English meaning', 'Tap counter with daily progress', 'Adjustable Arabic text size', 'Works offline'],
      },
      llms: `## What it does
- Shows the morning adhkaar (after Fajr) and evening adhkaar (after Asr), opening on the right one for the time of day.
- Each dhikr has its Arabic text, transliteration, an optional English meaning, and how many times to say it.
- A tap counter tracks each dhikr; progress is kept on the device for the current day.
- English meanings are explanatory renderings, not authoritative translations. Verify religious text with qualified sources before quoting.`,
    }),
  ],
})
