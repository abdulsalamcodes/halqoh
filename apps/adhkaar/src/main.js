import { mount } from 'svelte'
import Adhkaar from './Adhkaar.svelte'
import '@zad/shared/zad.css'
import { enableOffline, takeOver } from '@zad/shared/offline.js'

mount(Adhkaar, { target: takeOver(document.getElementById('app')) })
enableOffline()
