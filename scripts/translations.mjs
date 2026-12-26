// Fetches the ayah meanings Tikrar shows, from QuranEnc.com, into
// apps/tikrar/src/meanings. Run it again to take their latest versions:
//   npm run translations
//
// QuranEnc's terms: change nothing, credit the publisher and QuranEnc.com, give
// the version number, and keep up with new versions. So the text is stored just
// as it comes, and nothing is written unless every ayah is there.
import { writeFileSync, mkdirSync } from 'node:fs'
import { SURAHS } from '../apps/tikrar/src/quran.js'

const API = 'https://quranenc.com/api/v1/translation'
const OUT = new URL('../apps/tikrar/src/meanings/', import.meta.url)
const KEYS = { en: 'english_saheeh', ha: 'hausa_gummi', yo: 'yoruba_mikail' }

async function get(url) {
  for (let tries = 1; ; tries++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
      if (!res.ok) throw new Error(`${res.status} from ${url}`)
      return await res.json()
    } catch (e) { if (tries === 4) throw e }
  }
}

const about = (await get(`${API}s/list`)).translations
mkdirSync(OUT, { recursive: true })

await Promise.all(Object.entries(KEYS).map(async ([lang, key]) => {
  const { version, title, description } = about.find(t => t.key === key)
  const surahs = []
  const queue = SURAHS.map((_, n) => n + 1)
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let s; (s = queue.shift());) surahs[s - 1] = (await get(`${API}/sura/${key}/${s}`)).result
  }))
  surahs.forEach((rows, n) => {
    const right = rows.length === SURAHS[n][1] && rows.every((r, i) => +r.sura === n + 1 && +r.aya === i + 1 && r.translation.trim())
    if (!right) throw new Error(`${key}: surah ${n + 1} is incomplete`)
  })
  // [meaning, notes] for each ayah, in order.
  const ayahs = surahs.flat().map(r => (r.footnotes ? [r.translation, r.footnotes] : [r.translation]))
  const head = JSON.stringify({ key, version, title, description }).slice(0, -1)
  writeFileSync(new URL(`${lang}.json`, OUT), `${head},"ayahs":[\n${ayahs.map(a => JSON.stringify(a)).join(',\n')}\n]}\n`)
  console.log(`${lang}: ${title}, version ${version}, ${ayahs.length} ayahs`)
}))
