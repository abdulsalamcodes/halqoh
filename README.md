# Zad · زاد

Small, free Muslim apps at **[zad.com.ng](https://zad.com.ng)**. No sign-up, no ads — open one, use it, come back anytime.

| App | What it does | Address | Folder |
|---|---|---|---|
| Home | Directory of all apps | `zad.com.ng` | `apps/home` |
| Halqah | Islamic lectures & halaqat, with a daily calendar | `halqah.zad.com.ng` | `apps/halqah` |
| Adhkaar | Morning & evening adhkaar with a counter (offline) | `adhkaar.zad.com.ng` | `apps/adhkaar` |
| Planner | Ramadan / ibadah planner in small daily portions (offline) | `planner.zad.com.ng` | `apps/planner` |

## Layout

```
apps/<name>/        one deployable app each (Vite + Svelte)
packages/shared/    shared by every app
  src/apps.js         the list of apps: names, colours, icons, addresses
  src/AppSwitcher.svelte floating Zad button + app sheet (Adhkaar, Planner)
  src/AppsSheet.svelte   the app sheet (also behind Halqah's "Apps" button)
  src/zad.css       colours and base styles
  src/sw.js           offline support
  vite.js             zadConfig() + zadSite(): build setup and SEO
scripts/brand-images.mjs   draws social cards and icons
```

`zadSite()` generates each app's SEO from `apps.js` at build time: title, description, canonical URL, Open Graph / Twitter tags, JSON-LD, plus `robots.txt`, `sitemap.xml`, `llms.txt`, `manifest.webmanifest` and `favicon.svg`. Pages also carry plain-HTML content for crawlers that don't run JavaScript.

## Develop

```bash
npm install
npm run dev           # every app at once; open http://localhost:5170
npm run dev:home      # http://localhost:5170
npm run dev:halqah    # http://localhost:5173
npm run dev:adhkaar   # http://localhost:5176
npm run dev:planner   # http://localhost:5175
npm run build         # builds every app into apps/<name>/dist
npm run images        # redraws og.png and icons (needs Google Chrome)
```

In development, links between apps point at the local ports above.

Copy `.env.example` to `.env` at the repo root. `npm run dev` also serves Halqah's
admin API (`apps/halqah/api`) locally.

Public (built into Halqah's JavaScript, so anyone can read them):

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Server only (used by the admin API; never give these a `VITE_` prefix):

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_or_secret_key
ADMIN_PASSWORD=at-least-12-characters
ADMIN_SESSION_SECRET=at-least-32-random-characters   # openssl rand -base64 48
```

## Halqah: security

- Public pages read sessions with the anon key. Row level security
  (`apps/halqah/supabase/migrations/`) limits that key to published sessions.
- The admin page signs in and saves through serverless functions in
  `apps/halqah/api/admin/`. The password check, a signed HttpOnly session cookie,
  sign-in rate limiting and input checks run on the server, with the service key kept there.
- `apps/halqah/vercel.json` sets a Content Security Policy and other security headers.
- `apps/halqah/supabase/checks/security_check.sql` lists tables without row level
  security and what the public key may do. Run it after any database change.
- `npm test` runs the admin API and link-safety tests.

## Halqah: installable app (PWA)

- The manifest and icons are generated at build time (`npm run images` redraws the icons
  and iOS launch screens).
- `apps/halqah/pwa/sw.js` is Halqah's service worker template. `npm run build` fills in
  the file list and a version hash and writes `dist/sw.js`. Pages, scripts and styles are
  cached per build; session data is always fetched fresh, with the last copy kept only for
  offline use. The admin page and `/api/` routes are never cached.
- After a deploy, open pages show a small "Refresh" prompt.
- The service worker only runs in production builds, not in `npm run dev`.

## Add an app

1. Add an entry to `APPS` (and a port to `DEV_PORTS`) in `packages/shared/src/apps.js`.
2. Copy `apps/adhkaar` as a starting point: `package.json` (rename), `vite.config.js` (port, `zadSite({ id })`), `index.html`, `src/main.js`.
3. Add a `dev:<name>` script to the root `package.json`, then run `npm install` and `npm run images`.

The home page and app switcher pick it up automatically.

## Deploy (Vercel)

Create one Vercel project per app from this repo:

- **Root Directory:** `apps/<name>` (Vercel installs the workspace from the repo root).
- Build settings come from each app's `vercel.json`.
- **Domain:** `zad.com.ng` for `apps/home`, `<name>.zad.com.ng` for the others.
- Halqah needs the variables from `.env.example` set in its Vercel project.

DNS at your `.com.ng` registrar:

| Type | Name | Value |
|---|---|---|
| A | `@` | `76.76.21.21` |
| CNAME | `halqah` / `adhkaar` / `planner` | `cname.vercel-dns.com` |

Any static host works too: run `npm run build` and serve `apps/<name>/dist`.

## Contributing

If you've found a beneficial lecture that should be listed in Halqah, please contact us respectfully at abooubaydah01@gmail.com

Made for the Ummah.
