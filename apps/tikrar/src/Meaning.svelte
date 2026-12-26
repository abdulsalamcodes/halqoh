<script>
  // One ayah's meaning, below the page, with the page still in view above it.
  import { meanings } from './meanings.js'
  import { LANGS } from './mushaf.js'

  // `arabic`: the ayah's own words, when this sheet covers some of them.
  let { i, title, arabic, lang, hasPrev, hasNext, onlang, onmove, onclose } = $props()

  let tries = $state(0)
  const text = $derived((tries, meanings(lang)))
  // Note numbers are part of the text; only their size changes.
  const bits = t => t.split(/(\[\d+\])/)
  let body = $state()
  $effect(() => { i; lang; body?.scrollTo(0, 0) })
</script>

<section class="meaning" aria-label="Meaning of {title}">
  <header>
    <h2>{title}</h2>
    <span class="pick"><select aria-label="Language" value={lang} onchange={e => onlang(e.target.value)}>{#each Object.entries(LANGS) as [id, name]}<option value={id}>{name}</option>{/each}</select></span>
    <button aria-label="Close meaning" onclick={onclose}><svg class="i" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
  </header>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="body" bind:this={body} tabindex="0" role="region" aria-label="Meaning" aria-live="polite">
    {#if arabic}<p class="arabic" lang="ar" dir="rtl">{arabic}</p>{/if}
    {#await text}
      <p class="note">Opening…</p>
    {:then t}
      <p class="text" {lang}>{#each bits(t.ayahs[i][0]) as b}{#if /^\[\d+\]$/.test(b)}<sup>{b}</sup>{:else}{b}{/if}{/each}</p>
      {#if t.ayahs[i][1]}<p class="notes" {lang}>{t.ayahs[i][1]}</p>{/if}
      <p class="credit">{t.title}. From <a href="https://quranenc.com/en/browse/{t.key}" target="_blank" rel="noopener">QuranEnc.com</a>, version {t.version}.</p>
    {:catch}
      <p>This did not load. Connect to the internet once, and it will work offline after that.</p>
      <button class="btn quiet" onclick={() => tries++}>Try again</button>
    {/await}
  </div>
  <nav aria-label="Ayahs">
    <button disabled={!hasNext} onclick={() => onmove(1)}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg> Next ayah</button>
    <button disabled={!hasPrev} onclick={() => onmove(-1)}>Previous <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
  </nav>
</section>

<style>
  .meaning { position: absolute; z-index: 1; inset: auto 0 0; display: flex; flex-direction: column; height: 46dvh; background: var(--paper-raised); border-radius: var(--radius-l) var(--radius-l) 0 0; box-shadow: 0 -6px 24px rgba(24, 32, 28, .16); animation: rise .25s var(--ease); padding-bottom: env(safe-area-inset-bottom); }
  header { display: flex; align-items: center; gap: .5rem; padding: .5rem .5rem .25rem 1rem; }
  h2 { flex: 1; min-width: 0; font-size: 1rem; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  header button { width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: none; color: var(--ink); }
  header svg, nav svg { width: 18px; height: 18px; }
  .pick { position: relative; }
  .pick::after { content: ''; position: absolute; right: .85rem; top: 50%; width: 6px; height: 6px; margin-top: -5px; border: solid var(--ink-2); border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); pointer-events: none; }
  select { height: 44px; padding: 0 1.9rem 0 .75rem; border: 1px solid var(--line-strong); border-radius: var(--radius-s); background: var(--paper); color: var(--ink); font-size: 1rem; appearance: none; -webkit-appearance: none; }
  .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: .5rem 1rem 1rem; }
  .arabic { max-height: 9.5rem; margin-bottom: .75rem; padding-bottom: .5rem; overflow-y: auto; font: 1.35rem/2.1 'Amiri Quran', serif; border-bottom: 1px solid var(--line); }
  @keyframes rise { from { transform: translateY(100%); } }
  @media (prefers-reduced-motion: reduce) { .meaning { animation: none; } }
  .text { font-size: 1.08rem; line-height: 1.65; }
  sup { font-size: .68em; line-height: 0; color: var(--accent-deep); }
  .notes { margin-top: .9rem; padding-top: .9rem; border-top: 1px solid var(--line); font-size: var(--t-s); line-height: 1.6; color: var(--ink-2); white-space: pre-line; }
  .credit { margin-top: .9rem; font-size: var(--t-xs); color: var(--ink-2); }
  .credit a { color: var(--accent-deep); }
  .body .btn { margin-top: 1rem; }
  nav { display: flex; justify-content: space-between; padding: 0 .5rem; border-top: 1px solid var(--line); }
  nav button { min-height: 44px; padding: 0 .75rem; display: flex; align-items: center; gap: .3rem; border: 0; background: none; color: var(--accent-deep); }
  nav button:disabled { opacity: .35; }
  :is(button, select, .body):focus-visible { outline: 2px solid var(--accent-deep); outline-offset: -2px; }
</style>
