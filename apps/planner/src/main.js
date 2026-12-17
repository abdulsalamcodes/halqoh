import { mount } from 'svelte'
import Planner from './Planner.svelte'
import '@zad/shared/zad.css'
import { enableOffline, takeOver } from '@zad/shared/offline.js'

mount(Planner, { target: takeOver(document.getElementById('app')) })
enableOffline()
