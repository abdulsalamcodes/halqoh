// Halqah's local dev server: Vite for the site, plus the admin API functions
// from api/ (on Vercel these run as serverless functions).
//
// Server-only settings (ADMIN_PASSWORD, ADMIN_SESSION_SECRET,
// SUPABASE_SERVICE_ROLE_KEY) are read from .env here but are never given to
// the browser: Vite only exposes variables that start with VITE_.
import { createServer, loadEnv } from 'vite'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const root = process.cwd()            // apps/halqah
const repoRoot = resolve(root, '../..') // .env lives at the repo root

const env = loadEnv('development', repoRoot, '')
for (const [key, value] of Object.entries(env)) {
  if (process.env[key] === undefined) process.env[key] = value
}

const ROUTES = {
  '/api/admin/login': '../api/admin/login.js',
  '/api/admin/logout': '../api/admin/logout.js',
  '/api/admin/me': '../api/admin/me.js',
  '/api/admin/sessions': '../api/admin/sessions.js',
}

function adminApi() {
  return {
    name: 'halqoh-admin-api-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0]
        if (!path.startsWith('/api/')) return next()
        const file = ROUTES[path]
        if (!file) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Not found.' }))
          return
        }
        require(file)(req, res)
      })
    },
  }
}

const host = process.argv.includes('--host') ? true : undefined

const server = await createServer({
  configFile: 'vite.config.js',
  root,
  plugins: [adminApi()],
  server: { host },
})
await server.listen()
server.printUrls()
