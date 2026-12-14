import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
  plugins: [
    svelte(),
  ],
  base: '/',
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        mysessions: 'mysessions.html',
        about: 'about.html',
        admin: 'admin.html',
        calendar: 'calendar.html',
        adhkaar: 'adhkaar.html',
      },
    },
  },
})