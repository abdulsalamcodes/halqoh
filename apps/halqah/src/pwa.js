// Halqah's installable-app behaviour, from the shared Maqsid PWA code.
// Imported once by every page entry. Prompts sit above the bottom nav and
// the audio player.
import { initPwa, showNotification } from '@maqsid/shared/pwa.js'

initPwa({ name: 'Halqah', toastBottom: '9rem' })

export { showNotification }
