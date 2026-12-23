import { maqsidConfig, maqsidSite } from '@maqsid/shared/vite'

const prerender = `
    <h1>Tikrar: memorise the Quran by repetition</h1>
    <p>Tikrar works out what to recite each day and keeps count with you. Use it with your own mushaf. Free, no sign-up, works offline.</p>
    <h2>The method</h2>
    <ul>
      <li><strong>New portion:</strong> perfect it, then recite it 40 times (hifdh track) or 30 times (muraja’ah track).</li>
      <li><strong>Rabt:</strong> link together everything from about the last 32 days, every day.</li>
      <li><strong>Muraja’ah:</strong> from day 33 the oldest six days’ portions leave rabt every six days, and everything that has left is revised in full every six days.</li>
    </ul>
    <p>Missed a day? The plan waits for you.</p>`

export default maqsidConfig({
  id: 'tikrar',
  port: 5177,
  offline: true,
  plugins: [
    maqsidSite({
      id: 'tikrar',
      prerender,
      jsonld: {
        featureList: ['Daily Quran memorisation plan', '40 or 30 repetition counter', 'Rabt and muraja’ah schedule', 'Weak page list', 'Backup file', 'Works offline'],
      },
      llms: `## What it does
- Plans Quran memorisation with the Tikrar (repetition) method, on a hifdh track (40 repetitions) or a muraja'ah track (30 repetitions).
- Each day has up to three parts: the new portion, rabt (linking every portion from about the last 32 days), and muraja'ah (from day 33, older portions revised in full every six days).
- Missed days pause the plan instead of piling up.
- Shows page, line, surah and ayah references for the 604-page Madani mushaf. It does not contain the Quran text and does not check recitation.
- Progress stays on the device and can be saved to a backup file.`,
    }),
  ],
})
