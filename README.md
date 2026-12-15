# Halqoh Vibes

An Islamic audio lecture discovery platform built with Svelte.

## About

Halqoh is a directory of curated Islamic knowledge sessions (halqoh/sittings) compiled for easy discovery by Muslims worldwide. The goal is simple: help people find authentic lectures from trusted scholars.

We ask Allah to accept this effort as an act of Ibadah (worship).

## Getting Started

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

## Environment Variables

Copy `.env.example` to `.env` for local development. `npm run dev` serves the
site and the admin API together.

Public (built into the site's JavaScript, so anyone can read them):

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Server only (used by the admin API in `api/`; never give these a `VITE_` prefix):

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_or_secret_key
ADMIN_PASSWORD=at-least-12-characters
ADMIN_SESSION_SECRET=at-least-32-random-characters   # openssl rand -base64 48
```

## Security

- The public pages read sessions with the anon key. Row level security
  (`supabase/migrations/`) limits that key to reading published sessions.
- The admin page signs in and saves through serverless functions in `api/admin/`.
  The password check, a signed HttpOnly session cookie, sign-in rate limiting
  and input checks all run on the server, with the service key kept there.
- `vercel.json` sets a Content Security Policy and other security headers.
- `supabase/checks/security_check.sql` lists tables without row level security
  and what the public key may do. Run it after any database change.
- `npm test` runs the admin API and link-safety tests.

## Installable app (PWA)

Halqoh installs to the home screen on Android and iPhone and opens like an app.

- `public/manifest.webmanifest` describes the app (name, colours, icons, shortcuts).
- `pwa/sw.js` is the service worker. `npm run build` fills in the file list and a
  version hash and writes it to `dist/sw.js`. Pages, scripts and styles are cached
  per build, so they open instantly and Adhkaar works offline. Session data from
  Supabase is always fetched fresh, with the last copy kept only for offline use.
  The admin page and the `/api/` routes are never cached.
- After a deploy, open pages show a small "Refresh" prompt, and the next page
  opened is the new version.
- Icons, favicons and iOS launch screens are drawn by
  `python3 scripts/generate-icons.py` (needs Pillow and NumPy).

The service worker only runs in production builds (`npm run build && npm run preview`),
not in `npm run dev`.

## Contributing

If you've found a beneficial lecture that should be listed here, please contact us respectfully at abooubaydah01@gmail.com

## License

Made with ❤️ for the Ummah

May Allah reward you with Jannah 🏡