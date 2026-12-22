import { mount } from 'svelte'
import Planner from './Planner.svelte'
import '@maqsid/shared/maqsid.css'
import { enableOffline, takeOver } from '@maqsid/shared/offline.js'

mount(Planner, { target: takeOver(document.getElementById('app')) })
enableOffline('Planner')
