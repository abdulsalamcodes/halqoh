<script>
  import { dialog } from './dialog.js'
  import { sizesFor } from './engine.js'
  import { span } from './format.js'
  import Forecast from './Forecast.svelte'

  let { plan, info, install, onsize, onbackup, onrestore, onreset, onclose } = $props()
  let sure = $state(false)
  const left = $derived(Math.max(0, info.ends.length - plan.ends.length))
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="overlay" onclick={e => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-label="Your plan" tabindex="-1" use:dialog={onclose}>
    <div class="sheet-head">
      <div><h2>Your plan</h2><p class="note">Juz {plan.from}{plan.to !== plan.from ? ` to juz ${plan.to}` : ''}, {info.reps} repetitions</p></div>
      <button class="round" aria-label="Close" onclick={onclose}><svg class="i" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
    </div>

    <section>
      <h3>Keep your progress safe</h3>
      <p class="note">It lives only in this browser, which can clear it. Save a backup file somewhere else, such as your email or cloud drive.</p>
      <button class="btn" onclick={onbackup}>Save a backup file</button>
      <button class="btn quiet" onclick={onrestore}>Restore from a backup</button>
      {#if !installed}
        {#if install}<button class="btn quiet" onclick={install}>Install the app</button>
        {:else if ios}<p class="note">On iPhone, also tap Share, then “Add to Home Screen”. The installed app starts empty, so save a backup here first and restore it there.</p>{/if}
      {/if}
    </section>

    {#if left}
      <section>
        <h3>New portion each day</h3>
        <div class="choices">
          {#each sizesFor(plan.track, plan.size) as s}<button class="choice" aria-pressed={plan.size === s.id} onclick={() => onsize(s.id)}>{s.label}</button>{/each}
        </div>
        <p class="note">{left} new {left === 1 ? 'portion' : 'portions'} left{left >= 60 ? `, about ${span(left)}` : ''}.{info.finishedToday ? ' A new pace starts with your next day.' : ''}</p>
        <Forecast ends={info.ends} reps={info.reps} day={info.day} />
      </section>
    {/if}

    <section>
      <h3>Start over</h3>
      {#if sure}
        <p class="note">This removes all {plan.days.length} completed {plan.days.length === 1 ? 'day' : 'days'} from this device. It can’t be undone without a backup file.</p>
        <button class="btn danger" onclick={onreset}>Remove my plan</button>
        <button class="btn quiet" onclick={() => sure = false}>Keep it</button>
      {:else}
        <button class="btn quiet" onclick={() => sure = true}>Remove this plan…</button>
      {/if}
    </section>
  </div>
</div>

<style>
  section { display: grid; gap: .6rem; padding: 1.25rem 0; border-top: 1px solid var(--line); }
  h3 { font-size: 1rem; font-weight: 500; }
  .danger { background: #8E3B2E; border-color: #8E3B2E; }
  .danger:hover { background: #742E23; }
</style>
