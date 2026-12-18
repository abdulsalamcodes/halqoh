import './polyfills'
import './pwa'
import { mount } from 'svelte'
import Discover from './components/Discover.svelte'
import './app.css'
import { takeOver } from '@maqsid/shared/offline.js'

mount(Discover, {
  target: takeOver(document.getElementById('app')),
})