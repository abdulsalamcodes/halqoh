// What the ayahs mean, one file for each language, fetched when first wanted
// and kept by the service worker. The files come from QuranEnc.com and must not
// be edited: see scripts/translations.mjs.
import en from './meanings/en.json?url'
import ha from './meanings/ha.json?url'
import yo from './meanings/yo.json?url'

const FILES = { en, ha, yo }
const loaded = {}

/** { key, version, title, ayahs: [[meaning, notes?]] }, in mushaf order. */
export function meanings(lang) {
  return (loaded[lang] ??= fetch(FILES[lang])
    .then(res => { if (!res.ok) throw new Error(res.status); return res.json() })
    .then(data => { if (data.ayahs?.length !== 6236) throw new Error('incomplete'); return data })
    .catch(e => { delete loaded[lang]; throw e }))
}
