<script>
  import { dialog } from './dialog.js'
  import { TRACKS, sizesFor } from './engine.js'
  import { span } from './format.js'
  import Forecast from './Forecast.svelte'

  let { masaar, install, onsize, onpause, onbackup, onrestore, onremove, onclose } = $props()
  let sure = $state(null) // the track they are about to remove
  const duo = $derived(masaar.length > 1)
  const left = ({ plan, info }) => Math.max(0, info.ends.length - plan.ends.length)
  const juz = p => `Juz ${p.from}${p.to !== p.from ? ` to juz ${p.to}` : ''}`
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="overlay" onclick={e => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-label={duo ? 'Your two masaar' : 'Your plan'} tabindex="-1" use:dialog={onclose}>
    <div class="sheet-head">
      <div><h2>{duo ? 'Your two masaar' : 'Your plan'}</h2>{#if !duo}<p class="note">{juz(masaar[0].plan)}, {masaar[0].info.reps} repetitions</p>{/if}</div>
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

    {#each masaar as m (m.plan.track)}
      {@const { plan, info } = m}
      {@const name = TRACKS[plan.track].name}
      <section aria-label={name}>
        {#if duo}
          <h3>{name}{plan.paused ? ', paused' : ''}</h3>
          <p class="note">{juz(plan)}, {info.reps} repetitions</p>
        {/if}
        {#if left(m)}
          <h4>New portion each day</h4>
          <div class="choices">
            {#each sizesFor(plan.track, plan.size) as s}<button class="choice" aria-pressed={plan.size === s.id} onclick={() => onsize(plan, s.id)}>{s.label}</button>{/each}
          </div>
          <p class="note">{left(m)} new {left(m) === 1 ? 'portion' : 'portions'} left{left(m) >= 60 ? `, about ${span(left(m))}` : ''}.{info.finishedToday ? ' A new pace starts with your next day.' : ''}</p>
          <Forecast ends={info.ends} reps={info.reps} day={info.day} />
        {/if}
        {#if duo}
          <button class="btn quiet" onclick={() => onpause(plan)}>{plan.paused ? `Resume ${name}` : `Pause ${name}`}</button>
        {/if}
        {#if sure === plan.track}
          <p class="note">This removes {duo ? `your ${name} masaar and its` : 'all'} {plan.days.length} completed {plan.days.length === 1 ? 'day' : 'days'} from this device. It can’t be undone without a backup file.</p>
          <button class="btn danger" onclick={() => { sure = null; onremove(plan) }}>Remove {duo ? name : 'my plan'}</button>
          <button class="btn quiet" onclick={() => sure = null}>Keep it</button>
        {:else}
          <button class="btn quiet" onclick={() => sure = plan.track}>Remove {duo ? name : 'this plan'}…</button>
        {/if}
      </section>
    {/each}
  </div>
</div>

<style>
  section { display: grid; gap: .6rem; padding: 1.25rem 0; border-top: 1px solid var(--line); }
  h3 { font-size: 1rem; font-weight: 500; }
  h4 { font-size: 1rem; font-weight: 500; }
  h3 + .note { margin-top: -.5rem; }
  .danger { background: #8E3B2E; border-color: #8E3B2E; }
  .danger:hover { background: #742E23; }
</style>
