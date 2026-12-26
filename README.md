# Maqsid · مقصد

Free Muslim apps at **[maqsid.ng](https://maqsid.ng)**, built to help us on the path to Jannah — *al-Jannah hiya maqsaduna*, Jannah is our aim. No sign-up, no ads — open one, use it, come back anytime.

| App | What it does | Address | Folder |
|---|---|---|---|
| Home | Directory of all apps | `maqsid.ng` | `apps/home` |
| Halqah | Islamic lectures & halaqat, with a daily calendar | `halqah.maqsid.ng` | `apps/halqah` |
| Adhkaar | Morning & evening adhkaar with a counter (offline) | `adhkaar.maqsid.ng` | `apps/adhkaar` |
| Planner | Ramadan / ibadah planner in small daily portions (offline) | `planner.maqsid.ng` | `apps/planner` |
| Tikrar | Quran memorisation by repetition: new, rabt and muraja'ah (offline) | `tikrar.maqsid.ng` | `apps/tikrar` |

## Layout

```
apps/<name>/        one deployable app each (Vite + Svelte)
packages/shared/    shared by every app
  src/apps.js         the list of apps: names, colours, icons, addresses
  src/AppSwitcher.svelte floating Maqsid button + app sheet (Adhkaar, Planner)
  src/AppsSheet.svelte   the app sheet (also behind Halqah's "Apps" button)
  src/maqsid.css       colours and base styles
  src/pwa.js          offline support: registers the service worker, update and install prompts
  pwa/                service worker template and its build plugin
  vite.js             maqsidConfig() + maqsidSite(): build setup and SEO
scripts/brand-images.mjs   draws social cards and icons
scripts/fliers.mjs  draws the promotional fliers into ~/Downloads (npm run build, then npm run fliers)
```

`maqsidSite()` generates each app's SEO from `apps.js` at build time: title, description, canonical URL, Open Graph / Twitter tags, JSON-LD, plus `robots.txt`, `sitemap.xml`, `llms.txt`, `manifest.webmanifest` and `favicon.svg`. Pages also carry plain-HTML content for crawlers that don't run JavaScript.

## Develop

```bash
npm install
npm run dev           # every app at once; open http://localhost:5170
npm run dev:home      # http://localhost:5170
npm run dev:halqah    # http://localhost:5173
npm run dev:adhkaar   # http://localhost:5176
npm run dev:planner   # http://localhost:5175
npm run dev:tikrar    # http://localhost:5177
npm run build         # builds every app into apps/<name>/dist
npm run images        # redraws og.png and icons (needs Google Chrome)
```

In development, links between apps point at the local ports above.

No keys or accounts are needed: every app runs from what's in this repo.

## Halqah: session data

Halqah's sessions live in [`apps/halqah/src/data/sessions.json`](apps/halqah/src/data/sessions.json).
To add, change or remove a session, edit that file and commit it. Only entries with
`"status": "published"` are shown, newest `created_at` first. What is shown:

- Only regular (weekly or daily) sessions. One-time sessions stay in the file but are hidden.
- Ramadan-only classes appear only during Ramadan. Tafsir classes count as Ramadan-only by
  default; mark any other class with `"season": "ramadan"`, or give a tafsir class that runs
  all year `"season": "all-year"`.

## Halqah: sharing and posters

- Every teacher and session has its own page: `/teachers/<name>` and `/sessions/<title>`.
  `npm run build` writes them from `sessions.json` (see `apps/halqah/share/`), each with its
  own title and description, so a shared link shows a proper preview. They are in the sitemap.
- Teacher pages and session details have **Share link** and **Poster** buttons. Posters
  (1080 × 1350) are drawn on the device in `src/lib/poster.js`, with a QR code to the page;
  on phones they can be shared straight to WhatsApp, or downloaded.

## Installable apps that work offline (PWA)

Every app (Home, Halqah, Adhkaar, Planner, Tikrar) installs to a phone's home screen and works
offline from the first visit.

- `maqsidConfig({ id, offline: true })` turns it on. It adds the home-screen tags to every
  page and, at build time, writes `dist/sw.js` from `packages/shared/pwa/sw.js` with the
  build's file list and a version hash. The manifest and icons come from `maqsidSite()`
  (`npm run images` redraws the icons and iOS launch screens).
- The service worker precaches each build's pages, scripts, styles and icons, and the Google
  Fonts the pages use. Halqah's sessions and the adhkaar are part of each app's bundle, and
  plans, counters and saved sessions stay on the device, so nothing an app shows needs the
  network.
- Still online-only: lecture audio and join links (other sites), WhatsApp sharing, and
  Halqah's teacher and session pages opened fresh from a link (offline they open in the cached
  Discover page). Each app is its own site, so an app works offline once it has been opened
  once; opening Home doesn't install the others.
- After a deploy, open pages show a small "Refresh" prompt. Phones also get a quiet install
  hint after a few visits.
- `src/main.js` calls `enableOffline('<App name>')` (Halqah: `src/pwa.js`). The service worker
  only runs in production builds, not in `npm run dev`.
- `npm test -w @maqsid/shared` runs the service worker against a model of the browser's caches,
  online and offline.

## Tikrar: the method

The rules live in `apps/tikrar/src/engine.js` and are covered by `npm test`.

The Quran reader and the ayah-by-ayah counter are in `Reader.svelte` and `mushaf.js`. The text, `src/quran-uthmani.txt`, is a verbatim copy from the [Tanzil Project](https://tanzil.net) (CC BY 3.0: no changes allowed, keep the credit and link). A test pins its hash. To take a Tanzil correction, download "Uthmani, text with aya numbers" again and update the hash.

Ayah meanings (`src/meanings`, English, Hausa and Yoruba) come from [QuranEnc.com](https://quranenc.com). Its terms: change nothing, credit the publisher and QuranEnc.com with the version, and keep up to date. Run `npm run translations` now and then to take new versions. They download when first opened, then work offline.

- **New:** perfect the day's portion, then recite it 40 times (hifdh track) or 30 (muraja'ah track).
- **Rabt:** every day, link every portion that has not moved to muraja'ah yet (26 to 31 days' worth).
- **Muraja'ah:** from day 33, the oldest six portions leave rabt every six days (6, 12, 18…). Everything
  that has left is revised once in every six days, one sixth a day.
- A day only moves on when all its parts are done, so missed days pause the plan.
- A person can run one hifdh masaar and one muraja'ah masaar at once. Each keeps its own days and pace, no juz is
  in both, and either can be paused. `plan.js` holds this and turns older single-plan saves into the new form.
- Page and line references are for the 604-page, 15-line Madani mushaf (`quran.js`). The reader breaks
  its lines where the 1405H print does (`mushaf-lines.js`, word counts only), or shows larger, flowing text.
- Progress is in `localStorage`, with a backup file people can save and restore.

## Add an app

1. Add an entry to `APPS` (and a port to `DEV_PORTS`) in `packages/shared/src/apps.js`.
2. Copy `apps/adhkaar` as a starting point: `package.json` (rename), `vite.config.js` (`id`, port, `maqsidSite({ id })`), `index.html`, `src/main.js` (`enableOffline('<name>')`).
3. Add a `dev:<name>` script to the root `package.json`, then run `npm install` and `npm run images`.
4. In the root `vercel.json`, add a service for it and a host rewrite above the `home` catch-all.

The home page and app switcher pick it up automatically.

## Deploy (Vercel)

All the apps deploy from **one Vercel project** using [Vercel Services](https://vercel.com/docs/services)
(beta). The root `vercel.json` defines one service per app and sends each domain to its app:

| Domain | Service | Folder |
|---|---|---|
| `halqah.maqsid.ng` | `halqah` | `apps/halqah` |
| `adhkaar.maqsid.ng` | `adhkaar` | `apps/adhkaar` |
| `planner.maqsid.ng` | `planner` | `apps/planner` |
| `tikrar.maqsid.ng` | `tikrar` | `apps/tikrar` |
| `maqsid.ng` and any other host | `home` | `apps/home` |
| `www.maqsid.ng` | redirects to `maqsid.ng` | |

- Each service installs from the repo root (`cd ../.. && npm ci`), so the workspace and
  `packages/shared` resolve. Keep that: a per-app install can deploy green and still fail.
- Each app's headers (security policy, service worker and asset caching) live on its service.
- In the Vercel project, leave **Root Directory** empty (the repo root) and add all these
  domains to this one project.
- **Previews only show the home page**, because a preview has one address and the domain
  rules never match there. Check other apps locally with `npm run dev`.
- **After every production deploy, check every site**, not just the home page:

  ```bash
  for h in maqsid.ng halqah.maqsid.ng adhkaar.maqsid.ng planner.maqsid.ng tikrar.maqsid.ng; do printf '%s ' "$h"; curl -s -o /dev/null -w '%{http_code}\n' "https://$h/"; done
  ```

  All should print `200` (`www.maqsid.ng` gives `308`). If one fails, promote the previous
  deployment in Vercel to roll back.

DNS at your `.ng` registrar:

| Type | Name | Value |
|---|---|---|
| A | `@` | `76.76.21.21` |
| CNAME | `www` / `halqah` / `adhkaar` / `planner` / `tikrar` | `cname.vercel-dns.com` |

Any static host works too: run `npm run build` and serve `apps/<name>/dist`.

## Contributing

If you've found a beneficial lecture that should be listed in Halqah, please contact us respectfully at abooubaydah01@gmail.com

Made for the Ummah.
