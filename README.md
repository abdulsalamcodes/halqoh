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

Create a `.env` file in the root directory:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

## Installable app (PWA)

Halqoh installs to the home screen on Android and iPhone and opens like an app.

- `public/manifest.webmanifest` describes the app (name, colours, icons, shortcuts).
- `pwa/sw.js` is the service worker. `npm run build` fills in the file list and a
  version hash and writes it to `dist/sw.js`. Pages, scripts and styles are cached
  per build, so they open instantly and Adhkaar works offline. Session data from
  Supabase is always fetched fresh, with the last copy kept only for offline use.
  The admin page is never cached.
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