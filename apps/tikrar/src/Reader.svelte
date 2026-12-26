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
  import { fit } from './fit.js'
  import Meaning from './Meaning.svelte'
  import { parse, onPage, pageLines, pageOf, surahPage, juzOf, portionAyahs, drillSteps, readerState, READER_KEY, GROUPS, REPEATS, TEXT_SIZES } from './mushaf.js'

  let { mode: firstMode = 'read', pages = null, portion = null, masaar = 'hifz', title = '', reps = 0, count = 0, oncount, onperfect, onclose } = $props()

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
  let looking = $state(-1) // the ayah whose meaning is open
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
  const printed = $derived(ayahs && saved.view === 'mushaf' ? pageLines(page, ayahs) : null)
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
  const turn = by => { looking = -1; const n = at + by; if (mode === 'drill' && !pages) return; if (n >= 0 && n < total) show(span ? span[n] : n + 1) }

  function tapAyah(i) {
    if (hidden) peek = peek === i ? -1 : i
    else look(looking === i ? -1 : i)
  }
  let covered = $state(false) // the sheet hides some of the ayah, so it shows the words too
  async function look(i, moved = false) {
    looking = i
    if (i < 0) return
    panel = false
    show(pageOf(i))
    await tick()
    if (moved) reveal('.look')
    const top = document.querySelector('.meaning')?.offsetTop
    covered = [...scroller.querySelectorAll('.look')].some(e => [...e.getClientRects()].some(r => r.bottom - r.height / 4 > top))
  }
  /** Whether the next or previous ayah is on the pages open here. */
  const near = by => { const i = looking + by; return i >= 0 && i < ayahs.length && (!span || span.includes(pageOf(i))) }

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
  const slot = $derived(portion ? masaar : 'free')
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
    panel = !fits || !step || (!old.step && !old.count)
    follow()
  }
  function follow() { if (drill) show(pageOf(chosen[step?.from ?? 0])) ; peek = -1; reveal() }
  async function reveal(what = '.on') {
    await tick()
    scroller?.querySelector(what)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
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
    if (!step) panel = true // all joined: the sheet says so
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
    if (count + 1 >= reps) panel = true
    oncount(count + 1)
    show(pageOf(portionPart[0]))
    peek = -1
    if (partial) reveal()
  }

  const counted = $derived(mode === 'count' && count >= reps)
  const sheetName = $derived(finished || counted ? 'Alhamdulillah' : mode === 'drill' ? 'Ayahs and repeats' : mode === 'count' ? 'Today’s repetitions' : pages ? title : `Page ${page}`)

  const name = i => { const a = ayahs[i]; return `${SURAHS[a.surah - 1][0]} ${a.ayah}` }
  /** The number first, so a narrow box can't cut it off, then the surah if several are on offer. */
  const short = i => (ayahs[set.list[0]].surah === ayahs[set.list.at(-1)].surah ? ayahs[i].ayah : `${ayahs[i].ayah} · ${SURAHS[ayahs[i].surah - 1][0]}`)
  const between = (first, last) => {
    const a = ayahs[first], b = ayahs[last]
    if (a.i === b.i) return `Ayah ${a.ayah}`
    return a.surah === b.surah ? `Ayahs ${a.ayah}–${b.ayah}` : `${name(a.i)} – ${name(b.i)}`
  }
  const arabic = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])
  // A line's words with the gaps between them, so each gap can be stretched. A
  // pause mark keeps close to its word.
  const bits = text => text.split(/( (?![\u06D6-\u06DC\u06E9]))/)

  /** The same words, with each pause mark kept on its word's line. */
  const held = text => text.replace(/ (?=[\u06D6-\u06DC\u06E9])/g, '\u00A0')

  const surahsHere = $derived([...new Set(here.map(a => SURAHS[a.surah - 1][0]))].join(', '))
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="reader" role="dialog" aria-modal="true" aria-label={title || 'Quran'} tabindex="-1" use:dialog={() => (looking >= 0 ? looking = -1 : onclose())} onkeydown={key}>
  <header>
    <button class="round" aria-label="Close" onclick={onclose}><svg class="i" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
    {#if mode !== 'read' && pages && total > 1}<button class="leaf" aria-label="Next page" disabled={at >= total - 1} onclick={() => turn(1)}><svg class="i" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg></button>{/if}
    <button class="place" aria-haspopup="dialog" onclick={() => { panel = !panel; looking = -1 }}>
      <b>{surahsHere || title || 'Quran'}</b>
      <span class="note">Page {page}{total > 1 && pages ? `, ${at + 1} of ${total}` : ` · Juz ${juzOf(page)}`}
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></span>
    </button>
    {#if mode !== 'read' && pages && total > 1}<button class="leaf" aria-label="Previous page" disabled={at <= 0} onclick={() => turn(-1)}><svg class="i" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>{/if}
    <button class="round" aria-label="Hide words" aria-pressed={hidden} onclick={() => { hidden = !hidden; peek = looking = -1 }}>
      <svg class="i" viewBox="0 0 24 24">{#if hidden}<path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6 0 9.5 7 9.5 7a17 17 0 01-3 3.8M6.6 6.6A16.500 16.500 0 002.500 12S6 19 12 19a9.500 9.500 0 005.400-1.600" />{:else}<path d="M2.500 12S6 5 12 5s9.500 7 9.500 7-3.500 7-9.500 7-9.500-7-9.500-7z" /><circle cx="12" cy="12" r="3" />{/if}</svg>
    </button>
  </header>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="scroll" bind:this={scroller} ontouchstart={down} ontouchend={up}>
    {#if failed}
      <div class="wait"><p>The Quran text did not load. Check your connection and try again.</p><button class="btn" onclick={open}>Try again</button></div>
    {:else if !ayahs}
      <p class="wait note">Opening…</p>
    {:else if printed}
      {#key page}
        <div class="page printed" lang="ar" dir="rtl" class:hidden class:focus={active} use:fit>
          {#each printed as l}
            {#if l.surah}<h2><span>سورة {arabic(l.surah)}</span><b lang="en" dir="ltr">{SURAHS[l.surah - 1][0]}</b></h2>
            {:else if l.basmalah}<p class="line centred"><span>{l.basmalah}</span></p>
            {:else}<p class="line" class:centred={l.centred}><span>{#each l.parts as a, n}{#if n}<span class="gap">{' '}</span>{/if}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><span class="ayah" class:on={active?.has(a.i)} class:peek={peek === a.i} class:look={looking === a.i} onclick={() => tapAyah(a.i)}><span class="words">{#each bits(a.text) as b}{#if b === ' '}<span class="gap">{b}</span>{:else}{b}{/if}{/each}</span>{#if a.end}{#if a.text}<span class="gap">{' '}</span>{/if}<button class="end" lang="en" aria-label={hidden ? `Show ayah ${a.ayah}` : `Meaning of ayah ${a.ayah}`}>{'\u06DD' + arabic(a.ayah)}</button>{/if}</span>{/each}</span></p>{/if}
          {/each}
        </div>
      {/key}
    {:else}
      <div class="page" lang="ar" dir="rtl" class:hidden class:focus={active} style="font-size:{TEXT_SIZES[saved.text]}px">
        {#each here as a (a.i)}
          {#if a.ayah === 1}
            <h2><span>سورة {arabic(a.surah)}</span><b lang="en" dir="ltr">{SURAHS[a.surah - 1][0]}</b></h2>
            {#if a.basmalah}<p class="basmalah">{a.basmalah}</p>{/if}
          {/if}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <span class="ayah" class:on={active?.has(a.i)} class:peek={peek === a.i} class:look={looking === a.i} onclick={() => tapAyah(a.i)}><span class="words">{held(a.text)}</span>{'\u00A0'}<button class="end" lang="en" aria-label={hidden ? `Show ayah ${a.ayah}` : `Meaning of ayah ${a.ayah}`}>{'\u06DD' + arabic(a.ayah)}</button></span>{' '}
        {/each}
      </div>
    {/if}
  </div>

  {#if ayahs}
    {#if mode === 'drill' && step}
      {@render strip(tapDrill, undoDrill, drill.count, saved.reps, (step.join ? 'Join: ' : '') + between(chosen[step.from], chosen[step.to]), !drill.count && !drill.step)}
    {:else if mode === 'count' && !counted}
      {@render strip(tapCount, () => oncount(count - 1), count, reps, partial ? between(portionPart[0], portionPart.at(-1)) : 'Whole portion', !count)}
    {:else}
      <nav class="dock turn" aria-label="Pages">
        <button onclick={() => turn(1)} disabled={mode === 'drill' && !pages || at >= total - 1}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg> Next</button>
        <button class="handle" aria-haspopup="dialog" onclick={() => { panel = true; looking = -1 }}><i></i>{finished || counted ? 'Finished' : 'More'}</button>
        <button onclick={() => turn(-1)} disabled={mode === 'drill' && !pages || at <= 0}>Previous <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
      </nav>
    {/if}
  {/if}

  <!-- Everything else opens over the page, which never moves or changes size. -->
  {#if panel && ayahs}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="shade" onclick={() => panel = false}></div>
    <div class="panel" role="dialog" aria-modal="true" aria-label={sheetName} tabindex="-1" use:dialog={() => panel = false}>
      <div class="panel-head">
        <h2>{sheetName}</h2>
        <button aria-label="Close" onclick={() => panel = false}><svg class="i" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg></button>
      </div>
      {#if finished}
        <p class="done">You have learnt and joined these ayahs. Now recite them with the words hidden.</p>
        <button class="btn" onclick={() => { hidden = true; peek = -1; panel = false }}>Hide the words and recite</button>
        {#if onperfect}<button class="btn quiet" onclick={onperfect}>I’ve perfected it</button>
        {:else}<button class="btn quiet" onclick={() => { mode = 'read'; panel = false }}>Back to reading</button>{/if}
        <button class="btn quiet" onclick={() => { setDrill({ step: 0, count: 0 }); follow() }}>Start again</button>
      {:else if counted}
        <p class="done">All {reps} repetitions are done for today.</p>
        <button class="btn" onclick={onclose}>Continue</button>
      {:else if mode === 'drill' && drill}
        <div class="row">
          <span class="name">Ayahs</span>
          <span class="pick"><select aria-label="First ayah" value={drill.from} onchange={e => range({ from: +e.target.value })}>{#each set.list as i, n}<option value={n}>{short(i)}</option>{/each}</select></span>
          <span class="note">to</span>
          <span class="pick"><select aria-label="Last ayah" value={drill.to} onchange={e => range({ to: +e.target.value })}>{#each set.list as i, n}<option value={n}>{short(i)}</option>{/each}</select></span>
        </div>
        {@render choices('At a time', 'Ayahs at a time', GROUPS.map(g => [g, g]), saved.group, group => choose({ group }))}
        {@render choices('Repeat', 'Times to repeat each', REPEATS.map(r => [r, `${r}×`]), saved.reps, reps => choose({ reps }))}
        <label class="row"><span class="name wide">Join each new part to the ones before it</span>
          <input type="checkbox" role="switch" checked={saved.join} onchange={e => choose({ join: e.target.checked })} /></label>
        {#if !set.exact}<p class="note">Your portion is part of a page: these are the ayahs mostly on its lines. Change them if your teacher sets others.</p>{/if}
      {:else if mode === 'read' && !pages}
        <button class="btn learn" onclick={enterDrill}>Memorise this page, ayah by ayah</button>
        <label class="row"><span class="name">Surah</span>
          <span class="pick"><select value={here[0].surah} onchange={e => { show(surahPage(+e.target.value)); panel = false }}>{#each SURAHS as s, n}<option value={n + 1}>{n + 1}. {s[0]}</option>{/each}</select></span></label>
        <div class="row">
          <label class="half"><span class="name">Juz</span>
            <span class="pick"><select value={juzOf(page)} onchange={e => { show(JUZ_PAGES[e.target.value - 1]); panel = false }}>{#each JUZ_PAGES as _, n}<option value={n + 1}>{n + 1}</option>{/each}</select></span></label>
          <label class="half"><span class="page-name">Page</span>
            <input type="number" inputmode="numeric" min="1" max={PAGES} value={page} onchange={e => { const p = Math.round(+e.target.value); if (p >= 1 && p <= PAGES) { show(p); panel = false } else e.target.value = page }} /></label>
        </div>
      {/if}
      {#if !finished && !counted}
      {@render choices('Layout', 'Page layout', [['mushaf', 'Muṣḥaf'], ['flow', 'Larger text']], saved.view, view => save({ view }))}
      {#if saved.view === 'flow'}
        <div class="row size">
          <span class="name wide">Text size</span>
          <button aria-label="Smaller text" disabled={saved.text === 0} onclick={() => save({ text: saved.text - 1 })}>−</button>
          <button aria-label="Larger text size" disabled={saved.text === TEXT_SIZES.length - 1} onclick={() => save({ text: saved.text + 1 })}>+</button>
        </div>
      {/if}
      <p class="note">Tap any ayah to read its meaning.{mode === 'count' ? ' Tap the strip below the page after each recitation.' : ''}</p>
      {#if mode === 'drill'}<button class="btn" onclick={() => panel = false}>{drill.step || drill.count ? 'Continue' : 'Start'}</button>
      {:else}<p class="note source">Quran text: <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil Project</a>, unchanged. Pages and lines follow the Madani muṣḥaf, 1405H print.</p>{/if}
      {/if}
    </div>
  {/if}

  {#if ayahs && looking >= 0}
    <Meaning i={looking} title={name(looking)} arabic={covered ? ayahs[looking].text : ''} lang={saved.lang} hasPrev={near(-1)} hasNext={near(1)}
      onlang={lang => save({ lang })} onmove={by => look(looking + by, true)} onclose={() => looking = -1} />
  {/if}
</div>

<!-- One of a few: native radio buttons, drawn as a single bar. -->
{#snippet choices(name, label, options, value, onpick)}
  <div class="row">
    <span class="name" aria-hidden="true">{name}</span>
    <div class="seg" role="radiogroup" aria-label={label}>
      {#each options as [v, text] (v)}<label><input type="radio" name={label} value={v} checked={v === value} onchange={() => onpick(v)} /><span>{text}</span></label>{/each}
    </div>
  </div>
{/snippet}

{#snippet strip(ontap, onundo, n, of, label, first)}
  <div class="strip dock">
    <button class="undo" aria-label="Undo one" disabled={first} onclick={onundo}><svg class="i" viewBox="0 0 24 24"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" /></svg></button>
    <button class="tap" onclick={ontap} aria-label="Count one repetition of {label}. {n} of {of} done">
      <b class="what">{label}</b>
      <span class="n"><b>{n}</b> of {of}</span>
      <span class="beads" class:many={of > 20} aria-hidden="true">{#each Array(of) as _, i}<i class:on={i < n} class:next={i === n}></i>{/each}</span>
      <span class="plus" aria-hidden="true">+1</span>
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

  .reader > .shade { position: absolute; inset: 0; z-index: 2; max-width: none; background: rgba(24, 32, 28, .28); animation: show .2s; }
  .panel { position: absolute; z-index: 3; inset: auto 0 0; max-height: 80dvh; overflow-y: auto; overscroll-behavior: contain; padding: .25rem 1rem calc(1rem + env(safe-area-inset-bottom)); background: var(--paper); border-radius: var(--radius-l) var(--radius-l) 0 0; outline: none; animation: rise .25s var(--ease); }
  .panel-head { display: flex; align-items: center; margin-right: -.75rem; }
  .panel-head h2 { flex: 1; font-size: 1.1rem; font-weight: 500; }
  .panel-head button { width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: none; color: var(--ink); }
  .panel-head svg { width: 18px; height: 18px; }
  .panel > .btn { margin-top: .6rem; }
  .panel > .learn { margin: .25rem 0 .75rem; }
  .done { padding: .25rem 0 .5rem; color: var(--ink-2); }
  @keyframes rise { from { transform: translateY(100%); } }
  @keyframes show { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .panel, .reader > .shade { animation: none; } }
  .panel > .note { padding: .35rem 0; }
  /* Each row is a full 44px target, with a slimmer control drawn inside it. */
  .row { min-height: 44px; display: flex; align-items: center; gap: .6rem; font-size: var(--t-s); }
  .row + .row { border-top: 1px solid var(--line); }
  .name { flex: none; width: 4.4rem; color: var(--ink-2); }
  .name.wide { flex: 1; width: auto; }
  .half { flex: 1; min-width: 0; display: flex; align-items: center; gap: .6rem; }
  .page-name { color: var(--ink-2); }

  .pick { position: relative; flex: 1; min-width: 0; display: block; }
  .pick::after { content: ''; position: absolute; right: .85rem; top: 50%; width: 6px; height: 6px; margin-top: -5px; border: solid var(--ink-2); border-width: 0 1.5px 1.5px 0; transform: rotate(45deg); pointer-events: none; }
  .pick select, .half input { width: 100%; height: 36px; padding: 0 1.75rem 0 .75rem; border: 1px solid var(--line-strong); border-radius: var(--radius-s); background: var(--paper-raised); color: var(--ink); font-size: 1rem; font-variant-numeric: tabular-nums; appearance: none; -webkit-appearance: none; text-overflow: ellipsis; }
  .half input { flex: 1; min-width: 0; padding-right: .75rem; -moz-appearance: textfield; appearance: textfield; }
  .half input::-webkit-inner-spin-button { display: none; }

  .seg { flex: 1; min-width: 0; display: flex; height: 36px; padding: 2px; border-radius: var(--radius-s); background: var(--paper-sunken); }
  .seg label { position: relative; flex: 1; display: grid; }
  .seg label::before { content: ''; position: absolute; inset: -6px 0; } /* the row's full height is tappable */
  .seg input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; }
  .seg span { display: grid; place-items: center; border-radius: calc(var(--radius-s) - 2px); font-size: .95rem; font-variant-numeric: tabular-nums; color: var(--ink-2); transition: background .15s, color .15s; }
  .seg input:checked + span { background: var(--accent); color: var(--paper-raised); font-weight: 500; }

  .row input[role='switch'] { flex: none; position: relative; width: 44px; height: 26px; margin: 0; border-radius: 26px; background: var(--ink-3); appearance: none; -webkit-appearance: none; transition: background .2s; }
  .row input[role='switch']::before { content: ''; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--paper-raised); transition: transform .2s; }
  .row input[role='switch']:checked { background: var(--accent); }
  .row input[role='switch']:checked::before { transform: translateX(18px); }

  .size button { width: 44px; height: 36px; border: 1px solid var(--line-strong); border-radius: var(--radius-s); background: var(--paper-raised); color: var(--ink); font-size: 1.2rem; line-height: 1; }
  .size button:disabled { opacity: .4; }
  .row :is(select, input, button):focus-visible, .seg input:focus-visible + span { outline: 2px solid var(--accent-deep); outline-offset: 2px; }
  label.row, .seg label { cursor: pointer; }
  @media (forced-colors: active) { .seg input:checked + span { outline: 2px solid; } }
  .source a { color: var(--accent-deep); }

  .scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: .25rem 1.25rem 1.5rem; }
  .wait { margin: 30vh auto 0; max-width: 340px; text-align: center; display: grid; gap: 1rem; }
  .page { font-family: 'Amiri Quran', 'IBM Plex Sans Arabic', serif; line-height: 2.3; text-align: justify; color: var(--ink); }
  .printed { padding: 0; line-height: var(--row); overflow: hidden; }
  .printed > :global(*) { height: var(--row); }
  .printed .line { white-space: nowrap; }
  /* Letters reach past their own line, so a line's highlight must tint the line
     above it, never cover it: that is what multiply is for. */
  .printed .line > span { display: inline-block; transform-origin: right; mix-blend-mode: multiply; }
  .printed .centred { text-align: center; }
  .printed .centred > span { transform-origin: center; }
  .scroll:has(.printed) { padding: 10px 1rem; }
  .page.printed h2 { margin: 0; padding-block: 0; line-height: 1; }
  .page h2 { display: flex; justify-content: space-between; align-items: center; margin: .75rem 0 .25rem; padding: .35rem .9rem; border-block: 1px solid var(--line-strong); font: 500 1rem/1.8 'IBM Plex Sans Arabic', sans-serif; color: var(--accent-deep); }
  .page h2 b { font-family: 'IBM Plex Sans', sans-serif; font-weight: 500; }
  .basmalah { text-align: center; }
  .ayah { border-radius: 6px; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  .end { display: inline; padding: 0; border: 0; background: none; font: inherit; color: var(--accent); white-space: nowrap; cursor: pointer; }
  .end:focus-visible { outline: 2px solid var(--accent-deep); border-radius: 6px; }
  .ayah { cursor: pointer; }
  .focus .ayah:not(.on) .words { color: var(--ink-3); }
  .focus .ayah.on { background: var(--accent-soft); mix-blend-mode: multiply; }
  .printed.focus .ayah.on { background: linear-gradient(var(--accent-soft), var(--accent-soft)) center / 100% calc(var(--row) - 2px) no-repeat; }
  .page .ayah.look { background: linear-gradient(#F1E3C6, #F1E3C6) center / 100% calc(var(--row, 2.2em) - 2px) no-repeat; mix-blend-mode: multiply; }
  .hidden .ayah:not(.peek) .words { color: transparent !important; background: linear-gradient(var(--line-strong), var(--line-strong)) 0 78% / 100% 1px no-repeat; user-select: none; -webkit-user-select: none; -webkit-box-decoration-break: clone; box-decoration-break: clone; }

  /* Whatever is at the bottom takes the same room, so the page keeps its size. */
  .dock { flex: none; height: calc(68px + env(safe-area-inset-bottom)); padding-bottom: env(safe-area-inset-bottom); border-top: 1px solid var(--line-strong); }
  .turn { display: flex; justify-content: space-between; align-items: stretch; padding-inline: .5rem; }
  .turn button:not(.handle) { width: 7rem; }
  .turn button:last-child { justify-content: flex-end; }
  /* The handle that says a sheet is waiting below. */
  nav .handle { flex: 1; flex-direction: column; justify-content: center; gap: .5rem; color: var(--ink); font-size: var(--t-s); }
  .handle i { width: 40px; height: 5px; border-radius: 5px; background: var(--ink-3); }
  .leaf { flex: none; width: 36px; height: 44px; margin-inline: -.4rem; display: grid; place-items: center; border: 0; background: none; color: var(--accent-deep); }
  .leaf:disabled { opacity: .3; }
  .leaf svg { width: 20px; height: 20px; }
  nav button { min-height: 44px; padding: 0 .75rem; display: flex; align-items: center; gap: .3rem; background: none; border: 0; color: var(--accent-deep); }
  nav button:disabled { opacity: .35; }
  nav svg { width: 18px; height: 18px; }

  /* The counter: a row of beads, and a button that says what a tap does. */
  .strip { display: flex; align-items: stretch; background: var(--paper-raised); touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  .strip button { border: 0; background: none; -webkit-tap-highlight-color: transparent; color: var(--ink); }
  .undo { flex: none; width: 52px; display: grid; place-items: center; }
  .undo svg { width: 20px; height: 20px; }
  .undo:disabled { color: var(--line-strong); }
  .tap { flex: 1; min-width: 0; display: grid; grid-template-columns: 1fr auto 50px; align-content: center; align-items: center; gap: .3rem .9rem; padding: 0 1rem 0 0; text-align: left; }
  .what { min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .n { white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--ink-2); font-size: var(--t-s); }
  .n b { font-weight: 400; font-size: 1.6rem; line-height: 1; color: var(--ink); }
  .beads { grid-column: 1 / 3; grid-row: 2; display: flex; gap: 4px; }
  .beads i { flex: 1; max-width: 18px; height: 8px; border-radius: 8px; background: var(--line); transition: background .2s; }
  .beads.many { gap: 2px; }
  .beads i.next { background: var(--line-strong); }
  .beads i.on { background: var(--accent); }
  .plus { grid-column: 3; grid-row: 1 / 3; width: 50px; height: 50px; display: grid; place-items: center; border-radius: 50%; background: var(--accent); color: var(--paper-raised); font-size: 1.2rem; font-weight: 500; box-shadow: 0 0 0 4px var(--accent-soft); transition: transform .12s; }
  .tap:active .plus { transform: scale(.9); background: var(--accent-deep); }
</style>
