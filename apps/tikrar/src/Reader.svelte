<script>
  // The Quran, a page at a time. Three ways to use it:
  //   read   any page, with a saved place
  //   drill  learn a few ayahs at a time, with a counter in the strip below
  //   count  the day's 30 or 40 repetitions, counted in the same strip
  import { onMount, tick, untrack } from 'svelte'
  import textUrl from './quran-uthmani.txt?url'
  import { dialog } from './dialog.js'
  import { stayAwake, buzz } from './wake.js'
  import { SURAHS, JUZ_PAGES, PAGES } from './quran.js'
  import { parse, onPage, pageOf, surahPage, juzOf, portionAyahs, drillSteps, readerState, READER_KEY, GROUPS, REPEATS, TEXT_SIZES } from './mushaf.js'

  let { mode: firstMode = 'read', pages = null, portion = null, title = '', reps = 0, count = 0, oncount, onperfect, onclose } = $props()

  const load = () => { try { return readerState(JSON.parse(localStorage.getItem(READER_KEY))) } catch { return readerState() } }
  let saved = $state.raw(load())
  function save(change) {
    saved = { ...saved, ...change }
    try { localStorage.setItem(READER_KEY, JSON.stringify(saved)) } catch {}
  }

  let mode = $state(untrack(() => firstMode))
  let page = $state(untrack(() => pages?.[0] ?? saved.page))
  let ayahs = $state.raw(null)
  let failed = $state(false)
  let hidden = $state(false)
  let peek = $state(-1)
  let panel = $state(false) // go-to list, or the ayah choices
  let scroller

  async function open() {
    failed = false
    try {
      const res = await fetch(textUrl)
      if (!res.ok) throw new Error(res.status)
      const text = parse(await res.text())
      // Show the text only in a font that has every mark, if it comes in time.
      await Promise.race([document.fonts.load('26px "Amiri Quran"', 'بِسْمِ'), new Promise(r => setTimeout(r, 4000))]).catch(() => {})
      ayahs = text
      if (mode === 'drill') enterDrill()
      else if (mode === 'count') { set = offer(portion); show(pageOf(portionPart[0])); reveal() }
    } catch { failed = true }
  }
  onMount(() => { open(); return stayAwake() })

  const here = $derived(ayahs ? onPage(page).map(i => ayahs[i]) : [])
  const span = $derived(pages ?? null)
  const at = $derived(span ? span.indexOf(page) : page - 1)
  const total = $derived(span ? span.length : PAGES)

  async function show(p) {
    if (p === page) return
    page = p
    peek = -1
    if (mode === 'read' && !pages) save({ page: p })
    await tick()
    scroller?.scrollTo(0, 0)
  }
  const turn = by => { const n = at + by; if (mode === 'drill' && !pages) return; if (n >= 0 && n < total) show(span ? span[n] : n + 1) }

  // The mushaf opens from the right: the next page is to the left.
  let touch = null
  const down = e => touch = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null
  function up(e) {
    if (!touch) return
    const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1]
    touch = null
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) turn(dx > 0 ? 1 : -1)
  }
  function key(e) {
    if (e.target.closest('select, input')) return
    if (e.key === 'ArrowLeft') turn(1)
    else if (e.key === 'ArrowRight') turn(-1)
  }

  // ── Ayah by ayah ───────────────────────────────────────────────────────
  const slot = $derived(portion ? 'portion' : 'free')
  let set = $state.raw(null) // the ayahs on offer: { key, list, from, to, exact }
  const drill = $derived(set && saved[slot]?.key === set.key ? saved[slot] : null)
  const chosen = $derived(drill ? set.list.slice(drill.from, drill.to + 1) : [])
  const steps = $derived(drillSteps(chosen.map(pageOf), saved.group, saved.join))
  const step = $derived(drill ? steps[drill.step] : null)
  const finished = $derived(!!drill && !step)
  // The day's ayahs while counting: as chosen when learning, or the estimate.
  const portionPart = $derived(set ? drill ? chosen : set.list.slice(set.from, set.to + 1) : [])
  const partial = $derived(mode === 'count' && !!set && portionPart.length < set.list.length)
  const active = $derived(partial ? new Set(portionPart) : mode !== 'drill' ? null : new Set(step ? chosen.slice(step.from, step.to + 1) : chosen))

  const setDrill = change => save({ [slot]: { ...drill, ...change } })

  const offer = runs => ({ key: JSON.stringify(runs), ...portionAyahs(runs, ayahs) })

  function enterDrill() {
    mode = 'drill'
    const runs = portion ?? [{ from: page, to: page, top: 0, bottom: 15 }]
    set = offer(runs)
    const old = saved[slot]
    const fits = old?.key === set.key && old.from <= old.to && old.to < set.list.length
    if (!fits) save({ [slot]: { key: set.key, from: set.from, to: set.to, step: 0, count: 0 } })
    panel = !fits || (!old.step && !old.count)
    follow()
  }
  function follow() { if (drill) show(pageOf(chosen[step?.from ?? 0])) ; peek = -1; reveal() }
  async function reveal() {
    await tick()
    scroller?.querySelector('.on')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  let lastTap = 0
  function quick() {
    const now = Date.now()
    if (now - lastTap < 250) return true // an accidental double tap
    lastTap = now
    return false
  }
  function tapDrill() {
    if (!step || quick()) return
    panel = false
    const n = drill.count + 1
    buzz(n >= saved.reps)
    if (n < saved.reps) { setDrill({ count: n }); if (pageOf(chosen[step.from]) !== page) follow(); peek = -1; return }
    setDrill({ step: drill.step + 1, count: 0 })
    follow()
  }
  function undoDrill() {
    if (drill.count) setDrill({ count: drill.count - 1 })
    else if (drill.step) { setDrill({ step: Math.min(drill.step, steps.length) - 1, count: saved.reps - 1 }); follow() }
  }
  /** Changing the choices keeps the person at the ayah they had reached. */
  function choose(change) {
    const ayah = step ? chosen[step.join ? step.to : step.from] : null
    const done = finished
    save(change)
    const n = done ? steps.length : Math.max(0, steps.findIndex(s => !s.join && ayah >= chosen[s.from] && ayah <= chosen[s.to]))
    setDrill({ step: n, count: 0 })
    follow()
  }
  function range(change) {
    const next = { from: drill.from, to: drill.to, ...change }
    if (next.from > next.to) 'from' in change ? next.to = next.from : next.from = next.to
    setDrill({ ...next, step: 0, count: 0 })
    follow()
  }

  function tapCount() {
    if (count >= reps || quick()) return
    buzz(count + 1 >= reps, (count + 1) % 10 === 0)
    oncount(count + 1)
    show(pageOf(portionPart[0]))
    peek = -1
    if (partial) reveal()
  }

  const name = i => { const a = ayahs[i]; return `${SURAHS[a.surah - 1][0]} ${a.ayah}` }
  const between = (first, last) => {
    const a = ayahs[first], b = ayahs[last]
    if (a.i === b.i) return `Ayah ${a.ayah}`
    return a.surah === b.surah ? `Ayahs ${a.ayah}–${b.ayah}` : `${name(a.i)} – ${name(b.i)}`
  }
  const arabic = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])
  const surahsHere = $derived([...new Set(here.map(a => SURAHS[a.surah - 1][0]))].join(', '))
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="reader" role="dialog" aria-modal="true" aria-label={title || 'Quran'} tabindex="-1" use:dialog={onclose} onkeydown={key}>
  <header>
    <button class="round" aria-label="Close" onclick={onclose}><svg class="i" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
    <button class="place" aria-expanded={panel} disabled={mode === 'count' || (mode === 'read' && !!pages)} onclick={() => panel = !panel}>
      <b>{surahsHere || title || 'Quran'}</b>
      <span class="note">{mode === 'drill' ? 'Ayahs and repeats' : `Page ${page} · Juz ${juzOf(page)}`}
        {#if mode === 'drill' || (mode === 'read' && !pages)}<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d={panel ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>{/if}</span>
    </button>
    <button class="round" aria-label="Hide words" aria-pressed={hidden} onclick={() => { hidden = !hidden; peek = -1 }}>
      <svg class="i" viewBox="0 0 24 24">{#if hidden}<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6 0 9.5 7 9.5 7a17 17 0 01-3 3.8M6.6 6.6A16.500 16.500 0 002.500 12S6 19 12 19a9.500 9.500 0 005.400-1.600" />{:else}<path d="M2.500 12S6 5 12 5s9.500 7 9.500 7-3.500 7-9.500 7-9.500-7-9.500-7z" /><circle cx="12" cy="12" r="3" />{/if}</svg>
    </button>
  </header>

  {#if panel && ayahs}
    <div class="panel">
      {#if mode === 'drill' && drill}
        <div class="two">
          <label>From <select value={drill.from} onchange={e => range({ from: +e.target.value })}>{#each set.list as i, n}<option value={n}>{name(i)}</option>{/each}</select></label>
          <label>To <select value={drill.to} onchange={e => range({ to: +e.target.value })}>{#each set.list as i, n}<option value={n}>{name(i)}</option>{/each}</select></label>
          <label>Ayahs at a time <select value={saved.group} onchange={e => choose({ group: +e.target.value })}>{#each GROUPS as g}<option value={g}>{g}</option>{/each}</select></label>
          <label>Repeat each <select value={saved.reps} onchange={e => choose({ reps: +e.target.value })}>{#each REPEATS as r}<option value={r}>{r} times</option>{/each}</select></label>
        </div>
        <label class="check"><input type="checkbox" checked={saved.join} onchange={e => choose({ join: e.target.checked })} /> Join each new part to the ones before it</label>
        {#if !set.exact}<p class="note">Your portion is part of a page, so these ayahs are an estimate. Set them to match your muṣḥaf.</p>{/if}
      {:else}
        <div class="two">
          <label>Surah <select value={here[0].surah} onchange={e => { show(surahPage(+e.target.value)); panel = false }}>{#each SURAHS as s, n}<option value={n + 1}>{n + 1}. {s[0]}</option>{/each}</select></label>
          <label>Juz <select value={juzOf(page)} onchange={e => { show(JUZ_PAGES[e.target.value - 1]); panel = false }}>{#each JUZ_PAGES as _, n}<option value={n + 1}>Juz {n + 1}</option>{/each}</select></label>
          <label>Page <input type="number" inputmode="numeric" min="1" max={PAGES} value={page} onchange={e => { const p = Math.round(+e.target.value); if (p >= 1 && p <= PAGES) { show(p); panel = false } else e.target.value = page }} /></label>
        </div>
        <p class="note source">Quran text: <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil Project</a>, unchanged. Pages begin and end as in the Madani muṣḥaf; the lines within them differ.</p>
      {/if}
      <div class="size">
        <span>Text size</span>
        <button class="round" aria-label="Smaller text" disabled={saved.text === 0} onclick={() => save({ text: saved.text - 1 })}>−</button>
        <button class="round" aria-label="Larger text" disabled={saved.text === TEXT_SIZES.length - 1} onclick={() => save({ text: saved.text + 1 })}>+</button>
      </div>
    </div>
  {/if}

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="scroll" bind:this={scroller} ontouchstart={down} ontouchend={up}>
    {#if failed}
      <div class="wait"><p>The Quran text did not load. Check your connection and try again.</p><button class="btn" onclick={open}>Try again</button></div>
    {:else if !ayahs}
      <p class="wait note">Opening…</p>
    {:else}
      <div class="page" lang="ar" dir="rtl" class:hidden class:focus={active} style="font-size:{TEXT_SIZES[saved.text]}px">
        {#each here as a (a.i)}
          {#if a.ayah === 1}
            <h2><span>سورة {arabic(a.surah)}</span><b lang="en" dir="ltr">{SURAHS[a.surah - 1][0]}</b></h2>
            {#if a.basmalah}<p class="basmalah">{a.basmalah}</p>{/if}
          {/if}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <span class="ayah" class:on={active?.has(a.i)} class:peek={peek === a.i} onclick={() => { if (hidden) peek = peek === a.i ? -1 : a.i }}><span class="words">{a.text}</span>{'\u00A0'}<span class="end">{'\u06DD' + arabic(a.ayah)}</span></span>{' '}
        {/each}
      </div>
    {/if}
  </div>

  {#if ayahs}
    {#if total > 1 && !(mode === 'drill' && !pages)}
      <nav aria-label="Pages">
        <button onclick={() => turn(1)} disabled={at >= total - 1}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg> Next</button>
        <span class="note">{pages ? `Page ${page} · ${at + 1} of ${total}` : `Page ${page}`}</span>
        <button onclick={() => turn(-1)} disabled={at <= 0}>Previous <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
      </nav>
    {/if}

    {#if mode === 'read' && !pages}
      <footer><button class="btn quiet" onclick={enterDrill}>Memorise this page, ayah by ayah</button></footer>
    {:else if mode === 'drill' && finished}
      <footer class="end-row">
        <p><b>All joined, alhamdulillah.</b> Hide the words and recite it from memory.</p>
        <div class="two">
          <button class="btn quiet" onclick={() => { setDrill({ step: 0, count: 0 }); follow() }}>Start again</button>
          {#if onperfect}<button class="btn" onclick={onperfect}>I’ve perfected it</button>
          {:else}<button class="btn" onclick={() => { mode = 'read'; panel = false }}>Back to reading</button>{/if}
        </div>
      </footer>
    {:else if mode === 'drill' && step}
      {@render strip(tapDrill, undoDrill, drill.count, saved.reps, (step.join ? 'Join: ' : '') + between(chosen[step.from], chosen[step.to]), `Step ${drill.step + 1} of ${steps.length}`, !drill.count && !drill.step)}
    {:else if mode === 'count'}
      {#if count >= reps}<footer><button class="btn" onclick={onclose}>All {reps} done, alhamdulillah</button></footer>
      {:else}{@render strip(tapCount, () => oncount(count - 1), count, reps, partial ? between(portionPart[0], portionPart.at(-1)) : 'Whole portion', 'Tap after each recitation', !count)}{/if}
    {/if}
  {/if}
</div>

{#snippet strip(ontap, onundo, n, of, label, note, first)}
  <div class="strip">
    <div class="bar"><i style="width:{(n / of) * 100}%"></i></div>
    <button class="undo" aria-label="Undo one" disabled={first} onclick={onundo}><svg class="i" viewBox="0 0 24 24"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" /></svg></button>
    <button class="tap" onclick={ontap} aria-label="Count one repetition of {label}. {n} of {of} done">
      <span class="what"><b>{label}</b><span class="note">{note}</span></span>
      <span class="n"><b>{n}</b> of {of}</span>
    </button>
  </div>
{/snippet}

<style>
  .reader { position: fixed; inset: 0; z-index: 120; background: var(--paper); display: flex; flex-direction: column; outline: none; padding-top: env(safe-area-inset-top); }
  .reader > * { width: 100%; max-width: 680px; margin-inline: auto; }
  header { display: flex; align-items: center; gap: .75rem; padding: .6rem 1rem; }
  .place { flex: 1; min-width: 0; min-height: 44px; display: grid; justify-items: center; background: none; border: 0; line-height: 1.3; color: var(--ink); }
  .place b { max-width: 100%; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .place .note { display: inline-flex; align-items: center; gap: .25rem; }
  .place svg { width: 14px; height: 14px; }
  .round[aria-pressed='true'] { background: var(--accent-soft); border-color: var(--accent); color: var(--accent-deep); }
  .round:disabled { opacity: .4; }

  .panel { padding: .25rem 1rem 1rem; display: grid; gap: .75rem; border-bottom: 1px solid var(--line-strong); max-height: 55dvh; overflow-y: auto; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
  .panel label { font-size: var(--t-s); color: var(--ink-2); min-width: 0; }
  .panel .two label { display: grid; gap: .25rem; }
  .panel select, .panel input[type='number'] { width: 100%; min-height: 44px; padding: 0 .6rem; border: 1px solid var(--line-strong); border-radius: var(--radius); background: var(--paper-raised); color: var(--ink); font-size: 1rem; }
  .check { display: flex; align-items: center; gap: .6rem; min-height: 44px; }
  .check input { width: 20px; height: 20px; accent-color: var(--accent); flex: none; }
  .size { display: flex; align-items: center; gap: .5rem; font-size: var(--t-s); color: var(--ink-2); }
  .size span { flex: 1; }
  .size .round { font-size: 1.25rem; }
  .source a { color: var(--accent-deep); }

  .scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: .25rem 1.25rem 1.5rem; }
  .wait { margin: 30vh auto 0; max-width: 340px; text-align: center; display: grid; gap: 1rem; }
  .page { font-family: 'Amiri Quran', 'IBM Plex Sans Arabic', serif; line-height: 2.3; text-align: justify; color: var(--ink); }
  .page h2 { display: flex; justify-content: space-between; align-items: center; margin: .75rem 0 .25rem; padding: .35rem .9rem; border-block: 1px solid var(--line-strong); font: 500 1rem/1.8 'IBM Plex Sans Arabic', sans-serif; color: var(--accent-deep); }
  .page h2 b { font-family: 'IBM Plex Sans', sans-serif; font-weight: 500; }
  .basmalah { text-align: center; }
  .ayah { border-radius: 6px; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  .end { color: var(--accent); white-space: nowrap; }
  .focus .ayah:not(.on) .words { color: var(--ink-3); }
  .focus .ayah.on { background: var(--accent-soft); }
  .hidden .ayah:not(.peek) .words { color: transparent !important; background: linear-gradient(var(--line-strong), var(--line-strong)) 0 78% / 100% 1px no-repeat; user-select: none; -webkit-user-select: none; -webkit-box-decoration-break: clone; box-decoration-break: clone; }

  nav { display: flex; justify-content: space-between; align-items: center; padding: 0 .5rem; border-top: 1px solid var(--line); }
  nav button { min-height: 44px; padding: 0 .75rem; display: flex; align-items: center; gap: .3rem; background: none; border: 0; color: var(--accent-deep); }
  nav button:disabled { opacity: .35; }
  nav svg { width: 18px; height: 18px; }
  footer { padding: .6rem 1rem calc(.9rem + env(safe-area-inset-bottom)); }
  .end-row { border-top: 1px solid var(--line); display: grid; gap: .75rem; }
  .end-row b { font-weight: 500; }
  .end-row .btn { padding-inline: .5rem; }

  .strip { position: relative; display: flex; background: var(--paper-raised); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  .bar { position: absolute; inset: -1px 0 auto; height: 3px; }
  .bar i { display: block; height: 100%; background: var(--accent); transition: width .2s; }
  .strip button { min-height: 76px; border: 0; background: none; -webkit-tap-highlight-color: transparent; color: var(--ink); }
  .undo { width: 60px; display: grid; place-items: center; border-right: 1px solid var(--line) !important; }
  .undo svg { width: 20px; height: 20px; }
  .undo:disabled { color: var(--line-strong); }
  .tap { flex: 1; min-width: 0; display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0 1.25rem; text-align: left; }
  .tap:active { background: var(--accent-soft); }
  .what { display: grid; min-width: 0; }
  .what b { font-weight: 500; }
  .n { white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--ink-2); }
  .n b { font-weight: 300; font-size: var(--t-2xl); color: var(--ink); }
</style>
