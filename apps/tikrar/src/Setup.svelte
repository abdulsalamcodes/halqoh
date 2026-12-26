<script>
  // Starting a masaar: four short screens, one question on each. The path at
  // the top fills in with the answers and leads back to any of them.
  import { onMount, tick, untrack } from 'svelte'
  import { fly } from 'svelte/transition'
  import { TRACKS, SIZES, LINES, RABT_DAYS, sizesFor, pageOrder, allEnds, nextEnd, dayWork, minutes, runs, pageLabel } from './engine.js'
  import { newPlan, juzOfPlan, juzHeld, giveUp, suggestJuz, together } from './plan.js'
  import { time, span } from './format.js'
  import { buzz } from './wake.js'
  import Forecast from './Forecast.svelte'

  // `other`: the masaar they already have, when this adds a second one.
  let { other = null, onstart, onrestore, onread, oncancel } = $props()

  const LAST = 3
  const JUZ = Array.from({ length: 30 }, (_, i) => i + 1)
  const PRESETS = [
    { name: 'From Al-Fatihah', from: 1, to: 30 },
    { name: 'From Juz ’Amma back', from: 30, to: 1 },
    { name: 'Only Juz ’Amma', from: 30, to: 30 },
  ]

  // A second masaar is always the other track, so it starts on the juz. These
  // are fixed for as long as this screen is up.
  const mine = untrack(() => other)
  const second = mine && Object.keys(TRACKS).find(t => t !== mine.track)
  const first = second ? 1 : 0
  const offer = mine ? suggestJuz(mine) : { from: 1, to: 30 }
  const taken = mine ? juzHeld(mine).begun : [] // begun there, so not on offer here
  const theirs = mine ? juzOfPlan(mine) : []
  const otherName = mine && TRACKS[mine.track].name
  const covers = (a, b) => j => j >= Math.min(a, b) && j <= Math.max(a, b)
  const presets = PRESETS.filter(p => !taken.some(covers(p.from, p.to)))

  let step = $state(first)
  let reached = $state(first) // the furthest screen seen
  let forward = $state(true)
  let track = $state(second)
  let from = $state(offer.from)
  let to = $state(offer.to)
  let picking = $state(false) // the start is chosen, the finish is not
  let size = $state(second && TRACKS[second].sizes[0]) // two at once: suggest the lightest
  let main

  const hifz = $derived(track !== 'murajaah')
  const reps = $derived(TRACKS[track ?? 'hifz'].reps)
  const pace = $derived(size ?? TRACKS[track ?? 'hifz'].size)
  const order = $derived(pageOrder(from, to))
  const ends = $derived(allEnds([], pace, order.length * LINES))
  const times = $derived(ends.map((_, i) => minutes(dayWork(ends, i + 1), reps)))
  const fullest = $derived(Math.max(...times))
  const count = $derived(Math.abs(to - from) + 1)
  const inRange = $derived(covers(from, to))
  const range = $derived(from === to ? `Juz ${from}` : `Juz ${from} to ${to}`)

  const juzText = (a, b) => (a === b ? `juz ${a}` : `juz ${a} to ${b}`)
  // The first masaar as it will be: juz it has not reached can move to this one.
  const kept = $derived(other && giveUp(other, from, to))
  const moved = $derived(kept && kept.to !== other.to)
  // Juz the first one gives up that this one doesn't take.
  const dropped = $derived(kept ? theirs.filter(j => !inRange(j) && !covers(kept.from, kept.to)(j)) : [])
  const both = $derived(other && together(kept, newPlan({ track, from, to, size: pace })))

  const finish = $derived.by(() => {
    const d = new Date()
    d.setDate(d.getDate() + ends.length - 1)
    return d.toLocaleDateString('en-GB', ends.length > 60 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' })
  })

  const stops = $derived([
    { name: 'Masaar', answer: track && TRACKS[track].name },
    { name: 'Quran', answer: reached > 1 && (from === to ? `Juz ${from}` : `Juz ${from}–${to}`) },
    { name: 'Pace', answer: reached > 2 && SIZES.find(s => s.id === pace).label },
    { name: 'Begin' },
  ])

  // One small page for each page the largest choice covers.
  const sizes = $derived(sizesFor(track ?? 'hifz'))
  const filled = $derived(nextEnd(0, pace, Infinity))
  const sheets = $derived(nextEnd(0, sizes.at(-1).id, Infinity) / LINES)

  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

  async function show(n) {
    if (n === step) return
    forward = n > step
    step = n
    reached = Math.max(reached, n)
    await tick()
    window.scrollTo(0, 0)
    main?.querySelector('h1')?.focus({ preventScroll: true })
  }
  // Each screen is a history entry, so the phone's back button goes back one.
  function next() {
    picking = false
    history.pushState({ setup: step + 1 }, '')
    show(step + 1)
  }
  const go = n => { if (n < step) history.go(n - step); else while (step < n) next() }

  function choose(id) {
    if (id !== track) { track = id; size = null; reached = 0 }
    buzz()
    next()
  }
  function tap(j) {
    buzz()
    // A stretch can't run over juz the other masaar has begun: start again here.
    if (picking && !taken.some(covers(from, j))) { to = j; picking = false }
    else { from = to = j; picking = true }
  }
  function preset(p) { buzz(); from = p.from; to = p.to; picking = false }

  function begin() {
    removeEventListener('popstate', back)
    history.go(-step)
    buzz(true)
    onstart(newPlan({ track, from, to, size: pace }), kept)
  }
  function back(e) {
    const n = e.state?.setup ?? 0
    if (n < first) oncancel()
    else show(Math.min(n, track ? LAST : 0))
  }

  onMount(() => {
    if (history.state?.setup) history.replaceState(null, '')
    if (second) history.pushState({ setup: 1 }, '') // so back closes this
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  })
</script>

<main bind:this={main}>
  <nav aria-label="Steps">
    <ol style="--done:{step / LAST}">
      {#each stops as s, i}
        <li class:past={i < step} class:now={i === step}>
          <button disabled={i > reached || i === step || i < first} aria-current={i === step ? 'step' : undefined} onclick={() => go(i)}>
            <span class="stop" aria-hidden="true"></span>
            <span class="answer">{s.answer || s.name}</span>
          </button>
        </li>
      {/each}
    </ol>
  </nav>

  {#key step}
    <div class="screen" in:fly={{ x: forward ? 48 : -48, duration: still() ? 0 : 280 }}>
      {#if step === 0}
        <header>
          <p class="ar" lang="ar">مسار</p>
          <h1 tabindex="-1">Choose your masaar</h1>
          <p class="lead">Your path to keeping the Quran, by repetition.</p>
        </header>
        <div class="tracks">
          {#each Object.entries(TRACKS) as [id, t]}
            <button class="track" class:picked={track === id} onclick={() => choose(id)}>
              <svg viewBox="-50 -50 100 100" aria-hidden="true">
                {#each Array(t.reps) as _, i}<line y1="-46" y2="-37" transform="rotate({(i + .5) * 360 / t.reps})" style="--i:{i}" />{/each}
                <text y="1" text-anchor="middle" dominant-baseline="middle">{t.reps}×</text>
              </svg>
              <span class="about">
                <span class="t-name"><b>{t.name}</b> <span lang="ar">{t.ar}</span></span>
                <span class="note">{t.hint}.</span>
              </span>
              <svg class="i go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          {/each}
        </div>
        <div class="other">
          <button onclick={onread}>Just read the Quran</button>
          <button onclick={onrestore}>I have a backup file</button>
        </div>

      {:else if step === 1}
        <header>
          {#if other}<p class="with">Alongside your {otherName}</p>{/if}
          <h1 tabindex="-1">{hifz ? 'What will you memorise?' : 'What have you memorised?'}</h1>
          <p class="lead" aria-live="polite">{picking ? `Starting at juz ${from}. Now tap where you finish.` : 'Tap the juz you start with, then the one you finish with.'}</p>
        </header>
        {#if presets.length}<div class="presets">
          {#each presets as p}<button aria-pressed={from === p.from && to === p.to && !picking} onclick={() => preset(p)}>{p.name}</button>{/each}
        </div>{/if}
        <div class="juz" role="group" aria-label="Juz">
          {#each JUZ as j}
            <button disabled={taken.includes(j)} class:theirs={theirs.includes(j)} class:in={inRange(j)} class:edge={j === from || j === to} class:picking={picking && j === from}
              style="--i:{Math.abs(j - from)}" aria-pressed={inRange(j)}
              aria-label="Juz {j}{j === from ? ', start' : ''}{j === to && !picking ? ', finish' : ''}{taken.includes(j) ? `, begun in your ${otherName}` : theirs.includes(j) ? `, planned in your ${otherName}` : ''}" onclick={() => tap(j)}>
              <b>{j}</b>
              {#if j === from}<small>Start</small>{:else if j === to}<small>Finish</small>{/if}
            </button>
          {/each}
        </div>
        {#if other}
          <p class="note legend"><i></i>In your {otherName}. Juz it has begun stay there.</p>
          {#if moved}<p class="moved" aria-live="polite">Your {otherName} hasn’t reached some of these yet, so they move here. It will now cover {juzText(kept.from, kept.to)} instead of {juzText(other.from, other.to)}.{dropped.length ? ` ${juzText(dropped[0], dropped.at(-1)).replace('j', 'J')} will be in neither.` : ''}</p>{/if}
        {/if}

      {:else if step === 2}
        <header>
          <h1 tabindex="-1">How much new each day?</h1>
          <p class="lead">You recite it {reps} times, so small and steady goes far.</p>
        </header>
        <div class="sheets" aria-hidden="true">
          {#each Array(sheets) as _, p}
            <span class="sheet-page">{#each Array(LINES) as _, l}<i class:on={p * LINES + l < filled} style="--i:{(p * LINES + l) % 30}"></i>{/each}</span>
          {/each}
        </div>
        <div class="paces" role="group" aria-label="New portion each day">
          {#each sizes as s}<button aria-pressed={pace === s.id} onclick={() => { buzz(); size = s.id }}>{s.label}</button>{/each}
        </div>
        <div class="outcome" aria-live="polite">
          <p class="note">You could finish around</p>
          <p class="when">{finish}</p>
          <p class="note">{ends.length} {ends.length === 1 ? 'day' : 'days'}{ends.length >= 60 ? `, about ${span(ends.length)}` : ''}, if you never miss one</p>
          <dl>
            <div><dt>Day 1</dt><dd>{time(times[0])}</dd></div>
            <div><dt>Fullest day</dt><dd>{time(fullest)}</dd></div>
          </dl>
          {#if both}
            <div class="both">
              <p>With your {otherName}</p>
              <dl>
                <div><dt>First day</dt><dd>{time(both.first)}</dd></div>
                <div><dt>Fullest day</dt><dd>{time(both.fullest)}</dd></div>
              </dl>
              {#if both.fullest > 240}<p class="note">That is a lot for one day. {pace === sizes[0].id ? `Make sure you have time for both, or choose a smaller portion for your ${otherName} in its settings.` : 'A smaller portion keeps both steady.'}</p>{/if}
            </div>
          {/if}
        </div>

      {:else}
        <header>
          <h1 tabindex="-1">Your masaar is ready</h1>
          <p class="lead">{TRACKS[track].name}, {range}, {SIZES.find(s => s.id === pace).label.toLowerCase()} a day.{#if both}{' '}With your {otherName}, days take from about {time(both.first)} to {time(both.fullest)}.{/if}</p>
          {#if moved}<p class="moved">Your {otherName} will now cover {juzText(kept.from, kept.to)}.</p>{/if}
        </header>
        <div class="ring" role="img" aria-label="{count} of 30 juz over {ends.length} days">
          <svg viewBox="-100 -100 200 200">
            {#each JUZ as j}<line y1="-92" y2="-76" transform="rotate({(j - .5) * 12})" class:on={inRange(j)} style="--i:{Math.abs(j - from)}" />{/each}
          </svg>
          <p><b>{count}</b><span class="note">juz in {ends.length} {ends.length === 1 ? 'day' : 'days'}</span></p>
        </div>
        <ol class="road">
          <li><b>Day 1</b><span>{runs([0, ends[0]], order).map(pageLabel).join(', ')}. Perfect it, then recite it {reps} times.</span></li>
          {#if ends.length > 1}<li><b>Day 2</b><span>Rabt begins: link the new portion to the ones before it.</span></li>{/if}
          {#if ends.length > RABT_DAYS}<li><b>Day {RABT_DAYS + 1}</b><span>Muraja’ah begins: older portions come back every six days.</span></li>{/if}
          <li class="end"><b>{finish}</b><span>{range} {hifz ? 'memorised' : 'mastered'}, in shaa Allah.</span></li>
        </ol>
        <details>
          <summary>How long each day takes</summary>
          <Forecast {ends} {reps} />
          <p class="note small">Estimated at 1½ minutes a page. Time to perfect each new portion is extra.</p>
        </details>
      {/if}
    </div>
  {/key}

  {#if step > 0}
    <div class="act">
      {#if other && step === first}<button class="cancel" onclick={() => history.back()}>Not now</button>{/if}
      <button class="btn" onclick={step === LAST ? begin : next}>
        {step === 1 ? `Continue with ${count === 30 ? 'all 30' : count} juz` : step === 2 ? 'See my masaar' : 'Begin, bismillah'}
      </button>
    </div>
  {/if}
</main>

<style>
  main { max-width: 560px; min-height: 100dvh; margin: 0 auto; padding: calc(1rem + env(safe-area-inset-top)) 1.25rem 0; display: flex; flex-direction: column; overflow-x: clip; }
  .screen { flex: 1; padding: 1.75rem 0 2rem; }
  header { margin-bottom: 1.5rem; }
  .ar { font-size: 1.5rem; color: var(--accent); line-height: 1.5; }
  h1 { font-weight: 300; font-size: var(--t-2xl); letter-spacing: -.02em; line-height: 1.1; outline: none; }
  .lead { margin-top: .6rem; color: var(--ink-2); }
  :where(button:not(.btn)) { color: var(--ink); -webkit-tap-highlight-color: transparent; }

  /* The path at the top */
  nav ol { list-style: none; position: relative; display: grid; grid-template-columns: repeat(4, 1fr); }
  nav ol::before, nav ol::after { content: ''; position: absolute; top: 15px; left: 12.5%; width: 75%; height: 2px; background: var(--line-strong); }
  nav ol::after { background: var(--accent); transform: scaleX(var(--done)); transform-origin: left; transition: transform .45s var(--ease); }
  nav button { position: relative; z-index: 1; width: 100%; min-height: 52px; padding: 6px 2px 0; display: grid; justify-items: center; align-content: start; gap: .25rem; background: none; border: 0; }
  .stop { width: 20px; height: 20px; border-radius: 50%; background: var(--paper); border: 2px solid var(--line-strong); transition: background .3s .15s, border-color .3s .15s, box-shadow .3s .15s; }
  .past .stop { background: var(--accent); border-color: var(--accent); }
  .now .stop { border-color: var(--accent); box-shadow: 0 0 0 5px var(--accent-soft); }
  .answer { max-width: 100%; font-size: var(--t-xs); color: var(--ink-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .past .answer { color: var(--accent-deep); font-weight: 500; }
  .now .answer { color: var(--ink); font-weight: 500; }

  /* 1. Masaar */
  .tracks { display: grid; gap: .75rem; }
  .track { display: flex; align-items: center; gap: 1rem; padding: 1.1rem 1rem; text-align: left; background: var(--paper-raised); border: 1px solid var(--line-strong); border-radius: var(--radius-l); transition: transform .12s, border-color .2s; }
  .track:active { transform: scale(.98); }
  .track:hover, .track.picked { border-color: var(--accent); }
  .track.picked { background: var(--accent-soft); }
  .track > svg:first-child { flex: none; width: 84px; height: 84px; }
  .track line { stroke: var(--accent); stroke-width: 3; stroke-linecap: round; animation: tick .3s calc(var(--i) * 18ms) both; }
  .track text { font-size: 24px; font-weight: 300; fill: var(--ink); }
  .about { flex: 1; min-width: 0; display: grid; gap: .25rem; }
  .t-name b { font-size: var(--t-l); font-weight: 500; }
  .t-name [lang] { color: var(--ink-2); font-size: var(--t-s); white-space: nowrap; }
  .go { width: 20px; height: 20px; color: var(--ink-3); }
  .other { margin-top: 1.5rem; display: flex; flex-wrap: wrap; gap: 0 1.5rem; }
  .other button { min-height: 44px; background: none; border: 0; color: var(--accent-deep); text-decoration: underline; text-underline-offset: 3px; }

  /* 2. Juz */
  .presets { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1.1rem; }
  .presets button { min-height: 44px; padding: 0 .9rem; font-size: var(--t-s); background: none; border: 1px solid var(--line-strong); border-radius: 999px; }
  .presets button[aria-pressed='true'], .paces button[aria-pressed='true'] { background: var(--accent-soft); border-color: var(--accent); color: var(--accent-deep); font-weight: 500; }
  .juz { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .juz button { aspect-ratio: 1; min-width: 0; padding: 0; display: grid; place-content: center; justify-items: center; line-height: 1.15; background: var(--paper-raised); border: 1px solid var(--line); border-radius: var(--radius); font-variant-numeric: tabular-nums; transition: background .22s calc(var(--i) * 14ms), color .22s calc(var(--i) * 14ms), transform .12s; }
  .juz button:active { transform: scale(.92); }
  .juz b { font-weight: 400; font-size: 1.1rem; }
  .juz small { font-size: .7rem; }
  .juz .in { background: var(--accent-soft); color: var(--accent-deep); border-color: transparent; }
  .juz .edge { background: var(--accent); color: var(--paper-raised); }
  .juz .edge b { font-weight: 500; }
  .juz .picking { box-shadow: 0 0 0 4px var(--accent-soft); }

  .juz .theirs:not(.in) { background: repeating-linear-gradient(135deg, var(--paper-sunken) 0 5px, transparent 5px 9px); }
  .juz button:disabled { color: var(--ink-3); background: var(--paper-sunken); cursor: default; }
  .legend { display: flex; align-items: center; gap: .5rem; margin-top: .9rem; }
  .legend i { flex: none; width: 16px; height: 16px; border: 1px solid var(--line); border-radius: 4px; background: repeating-linear-gradient(135deg, var(--line) 0 3px, transparent 3px 6px); }
  .moved { margin-top: .9rem; padding: .8rem 1rem; border-radius: var(--radius); background: #F1E3C6; color: #5F4310; font-size: var(--t-s); }
  .with { color: var(--accent-deep); font-weight: 500; margin-bottom: .35rem; }

  /* 3. Pace */
  .sheets { display: flex; justify-content: center; gap: .6rem; margin-bottom: 1.25rem; }
  .sheet-page { flex: 0 1 84px; padding: .6rem .55rem; display: grid; gap: 4px; background: var(--paper-raised); border: 1px solid var(--line-strong); border-radius: 6px; }
  .sheet-page i { height: 3px; border-radius: 2px; background: var(--line); transition: background .2s calc(var(--i) * 12ms); }
  .sheet-page i.on { background: var(--accent); }
  .paces { display: grid; grid-template-columns: repeat(4, 1fr); gap: .4rem; }
  .paces button { min-height: 52px; padding: .3rem; line-height: 1.2; font-size: var(--t-s); background: var(--paper-raised); border: 1px solid var(--line-strong); border-radius: var(--radius); }
  .outcome { margin-top: 1.5rem; padding-top: 1.25rem; border-top: 1px solid var(--line-strong); }
  .when { font-size: var(--t-xl); font-weight: 400; line-height: 1.3; color: var(--accent-deep); }
  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1rem; }
  dt { font-size: var(--t-s); color: var(--ink-2); }
  dd { margin: 0; font-weight: 500; font-variant-numeric: tabular-nums; }

  .both { margin-top: 1.25rem; padding: 1rem; border-radius: var(--radius); background: var(--paper-sunken); }
  .both > p:first-child { font-weight: 500; }
  .both dl { margin-top: .5rem; }
  .both > .note { margin-top: .75rem; }

  /* 4. The whole path */
  .ring { display: grid; place-items: center; margin: 0 auto 1.75rem; width: min(56vw, 220px); }
  .ring > * { grid-area: 1 / 1; }
  .ring svg { width: 100%; }
  .ring line { stroke: var(--line-strong); stroke-width: 6; stroke-linecap: round; }
  .ring line.on { stroke: var(--accent); animation: tick .35s calc(200ms + var(--i) * 35ms) both; }
  .ring p { display: grid; justify-items: center; }
  .ring b { font-weight: 300; font-size: 3.4rem; line-height: 1; font-variant-numeric: tabular-nums; }
  .road { list-style: none; }
  .road li { position: relative; padding: 0 0 1.1rem 1.75rem; display: grid; }
  .road li::before { content: ''; position: absolute; left: 0; top: .4rem; width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--accent); background: var(--paper); }
  .road li:not(.end)::after { content: ''; position: absolute; left: 5px; top: calc(.4rem + 12px); bottom: -.4rem; width: 2px; background: var(--accent-soft); }
  .road .end::before { background: #C9A765; border-color: #C9A765; }
  .road b { font-weight: 500; }
  .road span { color: var(--ink-2); font-size: var(--t-s); }
  summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; color: var(--accent-deep); text-decoration: underline; text-underline-offset: 3px; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  .small { margin-top: .9rem; font-size: var(--t-xs); }

  /* Leaves room for the Maqsid apps button beside it. */
  .act { position: sticky; bottom: 0; z-index: 2; margin: 0 -1.25rem; padding: .75rem 5.5rem calc(1rem + env(safe-area-inset-bottom)) 1.25rem; background: var(--paper); border-top: 1px solid var(--line); }
  .act { display: flex; gap: .6rem; }
  .cancel { flex: none; min-height: 52px; padding: 0 .75rem; background: none; border: 0; color: var(--accent-deep); text-decoration: underline; text-underline-offset: 3px; }
  @keyframes tick { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
</style>
