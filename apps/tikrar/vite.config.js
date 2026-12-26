import { maqsidConfig, maqsidSite } from '@maqsid/shared/vite'

const prerender = `
    <h1>Tikrar: memorise the Quran by repetition</h1>
    <p>Tikrar works out what to recite each day and keeps count with you. Read the Quran in it, learn a portion ayah by ayah, or use your own mushaf. Free, no sign-up, works offline.</p>
    <h2>The method</h2>
    <ul>
      <li><strong>New portion:</strong> perfect it, then recite it 40 times (hifdh track) or 30 times (muraja’ah track).</li>
      <li><strong>Rabt:</strong> link together everything from about the last 32 days, every day.</li>
      <li><strong>Muraja’ah:</strong> from day 33 the oldest six days’ portions leave rabt every six days, and everything that has left is revised in full every six days.</li>
    </ul>
    <h2>Read and learn</h2>
    <p>Read any page of the Quran, line for line like the Madani mushaf, or repeat a few ayahs at a time and join them as you go, with a counter below the text. Tap an ayah for its meaning in English, Hausa or Yoruba, from <a href="https://quranenc.com">QuranEnc.com</a>. Quran text from the <a href="https://tanzil.net">Tanzil Project</a>.</p>
    <p>Memorising and revising at once? Run one hifdh masaar and one muraja’ah masaar side by side. Missed a day? The plan waits for you.</p>`

export default maqsidConfig({
  id: 'tikrar',
  port: 5177,
  offline: { onDemand: /assets\/(en|ha|yo)-.*\.json$/ },
  plugins: [
    maqsidSite({
      id: 'tikrar',
      prerender,
      jsonld: {
        featureList: ['Daily Quran memorisation plan', '40 or 30 repetition counter', 'Rabt and muraja’ah schedule', 'Hifdh and muraja’ah side by side', 'Quran reader with the 15 lines of the Madani mushaf', 'Ayah by ayah repetition counter', 'Ayah meanings in English, Hausa and Yoruba', 'Weak page list', 'Backup file', 'Works offline'],
      },
      llms: `## What it does
- Plans Quran memorisation with the Tikrar (repetition) method, on a hifdh track (40 repetitions) or a muraja'ah track (30 repetitions).
- Each day has up to three parts: the new portion, rabt (linking every portion from about the last 32 days), and muraja'ah (from day 33, older portions revised in full every six days).
- One hifdh plan and one muraja'ah plan can run side by side, each with its own progress.
- Missed days pause the plan instead of piling up.
- Shows page, line, surah and ayah references for the 604-page Madani mushaf. It does not check recitation.
- Includes the Quran in Uthmani script (Tanzil Project text, unchanged), read by surah, juz or page.
- Ayah by ayah learning: repeat 1 to 5 ayahs 3 to 20 times each, joining them to the ones before, with a counter below the text.
- Progress stays on the device and can be saved to a backup file.`,
    }),
  ],
})
