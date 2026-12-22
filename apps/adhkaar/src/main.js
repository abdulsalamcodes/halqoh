import { mount } from 'svelte'
import Adhkaar from './Adhkaar.svelte'
import '@maqsid/shared/maqsid.css'
import { enableOffline, takeOver } from '@maqsid/shared/offline.js'

mount(Adhkaar, { target: takeOver(document.getElementById('app')) })
enableOffline('Adhkaar')
