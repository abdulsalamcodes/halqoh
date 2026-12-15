import './pwa'
import { mount } from 'svelte'
import Adhkaar from './components/Adhkaar.svelte'
import './app.css'

mount(Adhkaar, {
  target: document.getElementById('app'),
})
