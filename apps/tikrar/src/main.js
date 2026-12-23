import { mount } from 'svelte'
import Tikrar from './Tikrar.svelte'
import '@maqsid/shared/maqsid.css'
import './tikrar.css'
import { enableOffline, takeOver } from '@maqsid/shared/offline.js'

mount(Tikrar, { target: takeOver(document.getElementById('app')) })
enableOffline('Tikrar')
