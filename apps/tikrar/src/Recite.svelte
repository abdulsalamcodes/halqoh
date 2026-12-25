<script>
  // Rabt or muraja'ah: what to recite in one sitting, and where you stumbled.
  import { dialog } from './dialog.js'
  import { pageLabel, ayahLabel, runs, pagesIn } from './engine.js'

  let { title, hint, range, order, weak, done, ondone, onweak, onread, onclose } = $props()
  const parts = $derived(runs(range, order))
  const pages = $derived(pagesIn(range, order))
  const marked = $derived(pages.filter(p => weak.includes(p)).length)
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="overlay" onclick={e => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" use:dialog={onclose}>
    <div class="sheet-head">
      <div><h2>{title}</h2><p class="note">{hint}</p></div>
      <button class="round" aria-label="Close" onclick={onclose}><svg class="i" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
    </div>
    <ul class="parts">
      {#each parts as r}<li><b>{pageLabel(r)}</b><span class="note">{ayahLabel(r)}</span></li>{/each}
    </ul>
    <details>
      <summary>Mark pages where you stumbled{marked ? ` (${marked})` : ''}</summary>
      <p class="note">They join your weak pages until you say they are strong.</p>
      <div class="grid">
        {#each pages as p}<button aria-pressed={weak.includes(p)} aria-label="Page {p}" onclick={() => onweak(p)}>{p}</button>{/each}
      </div>
    </details>
    <button class="btn quiet" onclick={() => onread(pages)}>Open these pages</button>
    <button class="btn" class:quiet={done} onclick={ondone}>{done ? 'Mark as not recited' : 'I’ve recited it all'}</button>
  </div>
</div>

<style>
  .btn + .btn { margin-top: .6rem; }
  .parts { list-style: none; border-top: 1px solid var(--line); }
  .parts li { display: grid; padding: .8rem 0; border-bottom: 1px solid var(--line); }
  .parts b { font-weight: 500; font-size: var(--t-l); }
  details { margin: 1rem 0 1.25rem; }
  summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; color: var(--accent-deep); text-decoration: underline; text-underline-offset: 3px; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: .4rem; margin-top: .75rem; }
  .grid button { min-height: 44px; border: 1px solid var(--line-strong); border-radius: var(--radius-s); background: var(--paper-raised); font-variant-numeric: tabular-nums; }
  .grid button[aria-pressed='true'] { background: #F1E3C6; border-color: #A97F33; color: #5F4310; font-weight: 500; }
</style>
