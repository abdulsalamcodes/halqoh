<script>
  // Full-screen repetition counter: the whole middle of the screen is the button.
  import { onMount } from 'svelte'
  import { dialog } from './dialog.js'
  import { pageLabel, ayahLabel } from './engine.js'

  let { portion, reps, count, perfected, onperfect, oncount, onclose } = $props()

  const done = $derived(count >= reps)
  const ticks = $derived(Array.from({ length: reps }, (_, i) => (i * 360) / reps))
  let lastTap = 0

  function tap() {
    const now = Date.now()
    if (done || now - lastTap < 250) return // ignore an accidental double tap
    lastTap = now
    oncount(count + 1)
    try { navigator.vibrate?.(count + 1 >= reps ? [30, 60, 30] : (count + 1) % 10 ? 10 : 30) } catch {}
  }

  // Keep the screen awake while reciting.
  onMount(() => {
    let lock, gone = false
    const hold = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const l = await navigator.wakeLock?.request('screen')
        if (gone) l?.release()
        else lock = l
      } catch {}
    }
    hold()
    document.addEventListener('visibilitychange', hold)
    return () => { gone = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}) }
  })
</script>

<div class="screen" role="dialog" aria-modal="true" aria-label="New portion" tabindex="-1" use:dialog={onclose}>
  <header>
    <div>
      {#each portion as r}
        <h2>{pageLabel(r)}</h2>
        <p class="note">{ayahLabel(r)}{r.bottom - r.top < 15 && r.from === r.to ? ' (whole page)' : ''}</p>
      {/each}
    </div>
    <button class="round" aria-label="Close" onclick={onclose}><svg class="i" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
  </header>

  {#if !perfected}
    <div class="perfect">
      <h3>First, perfect it</h3>
      <p>Read this portion from the muṣḥaf until you can recite it from memory without a mistake. The {reps} repetitions start after that.</p>
      <button class="btn" onclick={onperfect}>I’ve perfected it</button>
    </div>
  {:else}
    <button class="tap" onclick={tap} aria-label={done ? `All ${reps} repetitions done` : `Count one repetition. ${count} of ${reps} done`}>
      <svg class="dial" viewBox="-100 -100 200 200" aria-hidden="true">
        {#each ticks as a, i}
          <line y1="-92" y2={(i + 1) % 10 ? -80 : -75} transform="rotate({a + 180 / reps})" class:on={i < count} />
        {/each}
      </svg>
      <span class="num"><strong>{count}</strong><span class="note">{done ? 'Complete, alhamdulillah' : `of ${reps}`}</span></span>
    </button>
    <p class="hint note">{done ? 'Your new portion is finished for today.' : 'Tap anywhere here after each recitation.'}</p>
    <footer>
      {#if done}
        <button class="btn" onclick={onclose}>Continue</button>
      {/if}
      <div class="fix">
        <button class="btn quiet" disabled={!count} onclick={() => oncount(count - 1)}>Undo one</button>
        <label class="btn quiet">Set count
          <input type="number" inputmode="numeric" min="0" max={reps} value={count}
            onchange={e => { const n = Math.min(reps, Math.max(0, Math.round(+e.target.value) || 0)); e.target.value = n; oncount(n) }} />
        </label>
      </div>
    </footer>
  {/if}
</div>

<style>
  .screen { position: fixed; inset: 0; z-index: 110; background: var(--paper); display: flex; flex-direction: column; padding: calc(1rem + env(safe-area-inset-top)) 1.25rem calc(1.25rem + env(safe-area-inset-bottom)); overflow-y: auto; outline: none; }
  .screen > * { width: 100%; max-width: 520px; margin-inline: auto; }
  header { display: flex; gap: 1rem; }
  header > div { flex: 1; }
  h2 { font-size: var(--t-l); font-weight: 500; }
  .perfect { margin-block: auto; display: grid; gap: 1rem; }
  .perfect h3 { font-weight: 300; font-size: var(--t-2xl); letter-spacing: -.02em; }
  .perfect p { color: var(--ink-2); margin-bottom: .75rem; }
  .tap { flex: 1; min-height: 260px; display: grid; place-items: center; border: 0; background: none; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
  .tap > * { grid-area: 1 / 1; }
  .dial { width: min(78vw, 46dvh, 380px); transition: transform .12s; }
  .tap:active .dial { transform: scale(.975); }
  line { stroke: var(--line-strong); stroke-width: 4; stroke-linecap: round; transition: stroke .2s; }
  line.on { stroke: var(--accent); }
  .num { display: grid; justify-items: center; }
  .num strong { font-weight: 300; font-size: clamp(4rem, 22vw, 6rem); line-height: 1; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
  .hint { text-align: center; margin-bottom: 1.25rem; }
  footer { display: grid; gap: .6rem; }
  .fix { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
  .fix .btn { padding-inline: .75rem; font-weight: 400; }
  input { width: 3.4rem; height: 34px; text-align: center; font-size: 1rem; border: 1px solid var(--line-strong); border-radius: var(--radius-s); background: var(--paper-raised); }
</style>
