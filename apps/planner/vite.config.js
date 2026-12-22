import { maqsidConfig, maqsidSite } from '@maqsid/shared/vite'

const prerender = `
  <h1>Ibadah Planner — Ramadan and every day</h1>
  <p lang="ar" dir="rtl">أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ</p>
  <p>“The most beloved deeds to Allah are the most consistent, even if small.” (Bukhari &amp; Muslim)</p>
  <p>Turn your ibadah goals into a small daily portion and keep it every day.</p>
  <ul>
    <li>Plan Ramadan, 30 days, 40 days, or any dates you choose.</li>
    <li>Finish the Quran once or more: see pages a day, juz, and pages after each salah.</li>
    <li>Plan a book, a tafsir, memorization, or daily habits like tahajjud and istighfar.</li>
    <li>Miss a day and the rest is spread gently over the days left.</li>
    <li>Add daily reminders to your calendar, print a tracker, or share your plan on WhatsApp.</li>
    <li>No account: your plan is saved on your phone.</li>
  </ul>`

export default maqsidConfig({
  id: 'planner',
  port: 5175,
  offline: true,
  plugins: [
    maqsidSite({
      id: 'planner',
      prerender,
      jsonld: {
        featureList: ['Ramadan and custom-period plans', 'Quran khatm schedule by page and juz', 'Book, tafsir and memorization goals', 'Daily habit tracking', 'Calendar reminders (.ics), printable tracker, WhatsApp sharing', 'Works offline, saved on device'],
      },
      llms: `## What it does
- A user picks a period (Ramadan — detected from the Umm al-Qura calendar — or 30/40/custom days) and adds goals.
- Goal types: Quran (complete it N times; 604 pages per khatm), book, tafsir, memorization (ayat, pages or hadith), and daily habits.
- Each goal becomes a daily portion, e.g. “Pages 43–63 · Juz 3”. If a day is missed, the remaining amount is spread over the remaining days.
- Progress, a day-by-day consistency grid and a streak are shown. The plan can be exported as calendar reminders (.ics), printed, shared, or moved to another device by link.
- Built around the hadith “The most beloved deeds to Allah are the most consistent, even if small.” (Bukhari and Muslim).`,
    }),
  ],
})
