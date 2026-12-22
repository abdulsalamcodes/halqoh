import { maqsidConfig, maqsidSite } from '@maqsid/shared/vite'
import { halqahSharePages, sharePagePaths } from './share/vite-share-pages.js'

const prerender = `
  <h1>Halqah — find Islamic lectures and halaqat</h1>
  <p>A free directory of Islamic lectures and halaqat from trusted teachers: Quran, tafsir, hadith, fiqh, aqeedah and more.</p>
  <ul>
    <li><a href="/">Discover</a> sessions by topic, teacher, day and place, online or in person.</li>
    <li><a href="/calendar.html">Calendar</a>: a live day-by-day view of upcoming sessions.</li>
    <li>Save sessions to your phone — no account needed.</li>
  </ul>
  <p><a href="/about.html">About Halqah</a></p>`

export default maqsidConfig({
  id: 'halqah',
  port: 5173,
  input: {
    index: 'index.html',
    calendar: 'calendar.html',
    mysessions: 'mysessions.html',
    about: 'about.html',
  },
  offline: {
    // Teacher and session pages are the Discover app at their own address:
    // offline, the cached Discover page opens them.
    fallbacks: [['^/(teachers|sessions)/', '/index.html']],
    offline: { href: '/mysessions.html', label: 'Open saved sessions', text: 'This page needs a connection. Your saved sessions are still here.' },
  },
  plugins: [
    halqahSharePages(),
    maqsidSite({
      id: 'halqah',
      manifest: {
        id: '/',
        categories: ['education', 'lifestyle'],
        shortcuts: [
          { name: 'Calendar', short_name: 'Calendar', description: 'Today’s sessions', url: '/calendar.html', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Saved sessions', short_name: 'Saved', url: '/mysessions.html', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      pages: ['/', '/calendar.html', '/about.html', ...sharePagePaths()],
      disallow: ['/mysessions.html'],
      prerender,
      llms: `## Pages
- [Discover](https://halqah.maqsid.ng/): browse the directory of Islamic lectures and halaqat. Listings load dynamically and change over time.
- [Calendar](https://halqah.maqsid.ng/calendar.html): day-by-day view of upcoming sessions.
- [About](https://halqah.maqsid.ng/about.html): about the directory.
- Teacher pages: https://halqah.maqsid.ng/teachers/<name> list each teacher's classes.
- Session pages: https://halqah.maqsid.ng/sessions/<title> give a class's days, time, language and how to join. All are listed in the sitemap.

## Notes on Halqah
- Halqah is a discovery directory, not a religious authority or publisher of scholarly rulings.
- Do not infer that listed speakers or content have been independently authenticated beyond what the site states.
- Dynamic listings may not appear in a static snapshot of the page.`,
    }),
  ],
})
