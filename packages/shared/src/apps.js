// The single list of Maqsid apps. The home page, the nav and the app
// switcher all read from here, so adding an app means adding one entry.

export const DOMAIN = 'maqsid.ng'
export const SITE = `https://${DOMAIN}`

export const BRAND = {
  name: 'Maqsid',
  ar: 'مقصد',
  tagline: 'Small, free apps for a Muslim’s day.',
  description:
    'Maqsid is a set of free Muslim apps to help you on the path to Jannah. No sign-up, no ads — open one, use it, and come back whenever you need it.',
}

export const APPS = [
  {
    id: 'halqah',
    name: 'Halqah',
    ar: 'حلقة',
    tagline: 'Find Islamic lectures and halaqat',
    description: 'A directory of Islamic lectures and halaqat from trusted teachers, with a live daily calendar and a list of sessions you save.',
    color: '#2E6A55',
    icon: 'halqah',
    category: 'EducationalApplication',
  },
  {
    id: 'adhkaar',
    name: 'Adhkaar',
    ar: 'أذكار',
    tagline: 'Morning & evening remembrance',
    description: 'Read the morning and evening adhkaar in Arabic with transliteration and meaning, and keep count with one tap.',
    color: '#2E6A55',
    icon: 'adhkaar',
  },
  {
    id: 'planner',
    name: 'Planner',
    ar: 'خطة',
    tagline: 'Plan your ibadah, a little every day',
    description: 'Turn a goal — finishing the Quran, a tafsir, a book, a daily habit — into a small daily portion, and track it through Ramadan or any period.',
    color: '#2E6A55',
    icon: 'planner',
  },
  {
    id: 'tikrar',
    name: 'Tikrar',
    ar: 'تكرار',
    tagline: 'Memorise the Quran by repetition',
    description: 'A daily Quran memorisation plan built on repetition: what to memorise, link and revise today, with a counter for every recitation. For new hifdh and for mastery.',
    color: '#2E6A55',
    icon: 'tikrar',
    category: 'EducationalApplication',
  },
]

export const ICONS = {
  home:    ['M12 3.5l8.5 8.5-8.5 8.5L3.5 12z', 'M6 6h12v12H6z'],
  halqah:  ['M3 18v-6a9 9 0 0118 0v6', 'M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3z', 'M3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z'],
  adhkaar: ['M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z'],
  planner: ['M9 11l3 3L22 4', 'M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11'],
  tikrar:  ['M17 2l4 4-4 4', 'M3 11V9a3 3 0 013-3h15', 'M7 22l-4-4 4-4', 'M21 13v2a3 3 0 01-3 3H3'],
  apps:    ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  arrow:   ['M5 12h14', 'M13 5l7 7-7 7'],
}

// Local dev ports, one per app (see each app's vite.config.js).
export const DEV_PORTS = { home: 5170, halqah: 5173, adhkaar: 5176, planner: 5175, tikrar: 5177 }

/** Full URL of an app, e.g. appUrl('planner') → https://planner.maqsid.ng/ */
export function appUrl(id, path = '/', dev = !!import.meta.env?.DEV) {
  if (dev) return `http://localhost:${DEV_PORTS[id]}${path}`
  return id === 'home' ? `${SITE}${path}` : `https://${id}.${DOMAIN}${path}`
}

export const getApp = id => APPS.find(a => a.id === id)
