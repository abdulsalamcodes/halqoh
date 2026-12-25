<script>
  import { TRACKS, sizesFor, LINES, pageOrder, allEnds, dayWork, minutes } from './engine.js'
  import { JUZ_PAGES } from './quran.js'
  import { newPlan } from './plan.js'
  import { time, span } from './format.js'
  import Forecast from './Forecast.svelte'

  let { onstart, onrestore, onread } = $props()

  let track = $state('hifz')
  let from = $state(1)
  let to = $state(30)
  let size = $state(TRACKS.hifz.size)

  function pick(id) {
    if (id === track) return
    track = id
    size = TRACKS[id].size
  }

  const reps = $derived(TRACKS[track].reps)
  const ends = $derived(allEnds([], size, pageOrder(from, to).length * LINES))
  const heaviest = $derived(Math.max(...ends.map((_, i) => minutes(dayWork(ends, i + 1), reps))))
  const juz = Array.from({ length: 30 }, (_, i) => i + 1)
</script>

<main>
  <header>
    <p class="ar" lang="ar">تكرار</p>
    <h1>Memorise by repetition</h1>
    <p class="lead">Tikrar tells you what to recite each day and keeps count. Recite from your own muṣḥaf or from the Quran here.</p>
    <button class="btn quiet read" onclick={onread}>Read the Quran</button>
  </header>

  <section>
    <h2 class="mono label">Your path</h2>
    <div class="tracks">
      {#each Object.entries(TRACKS) as [id, t]}
        <button class="choice" aria-pressed={track === id} onclick={() => pick(id)}>
          <span class="t-top"><b>{t.name}</b><span lang="ar">{t.ar}</span></span>
          <span class="note">{t.hint}. New portions ×{t.reps}.</span>
        </button>
      {/each}
    </div>
  </section>

  <section>
    <h2 class="mono label">{track === 'hifz' ? 'What you will memorise' : 'What you have memorised'}</h2>
    <div class="choices">
      <button class="choice" aria-pressed={from === 1 && to === 30} onclick={() => { from = 1; to = 30 }}>From the beginning</button>
      <button class="choice" aria-pressed={from === 30 && to === 1} onclick={() => { from = 30; to = 1 }}>From Juz ’Amma back</button>
    </div>
    <div class="range">
      <label>Start at
        <select bind:value={from}>{#each juz as j}<option value={j}>Juz {j} (p. {JUZ_PAGES[j - 1]})</option>{/each}</select>
      </label>
      <label>Finish with
        <select bind:value={to}>{#each juz as j}<option value={j}>Juz {j} (p. {JUZ_PAGES[j - 1]})</option>{/each}</select>
      </label>
    </div>
  </section>

  <section>
    <h2 class="mono label">New portion each day</h2>
    <div class="choices">
      {#each sizesFor(track) as s}<button class="choice" aria-pressed={size === s.id} onclick={() => size = s.id}>{s.label}</button>{/each}
    </div>
  </section>

  <section class="ahead" aria-live="polite">
    <h2>{ends.length} {ends.length === 1 ? 'day' : 'days'} of recitation</h2>
    <p class="note">
      {#if ends.length >= 60}About {span(ends.length)} if you never miss a day.{/if}
      The fullest day takes about {time(heaviest)}.
    </p>
    <Forecast {ends} {reps} />
    <p class="note small">Estimated at 1½ minutes a page. Time to perfect each new portion is extra.</p>
  </section>

  <button class="btn" onclick={() => onstart(newPlan({ track, from, to, size }))}>Begin, bismillah</button>
  <button class="btn quiet" onclick={onrestore}>I have a backup file</button>
</main>

<style>
  main { max-width: 560px; margin: 0 auto; padding: 2rem 1.25rem 7rem; display: grid; gap: 2rem; }
  .ar { font-size: 1.5rem; color: var(--accent); line-height: 1.5; }
  h1 { font-weight: 300; font-size: var(--t-2xl); letter-spacing: -.02em; line-height: 1.1; }
  .lead { margin-top: .75rem; color: var(--ink-2); }
  .btn.read { margin-top: 1.25rem; }
  section > .label { margin-bottom: .75rem; font-weight: 400; }
  .tracks { display: grid; gap: .5rem; }
  .tracks .choice { font-weight: 400; }
  .t-top { display: flex; justify-content: space-between; align-items: baseline; }
  .t-top b { font-weight: 500; }
  .range { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; margin-top: .75rem; }
  .range label { font-size: var(--t-s); color: var(--ink-2); display: grid; gap: .3rem; min-width: 0; }
  select { width: 100%; min-height: 48px; padding: 0 .7rem; border: 1px solid var(--line-strong); border-radius: var(--radius); background: var(--paper-raised); color: var(--ink); font-size: 1rem; }
  .ahead { border-top: 1px solid var(--line-strong); padding-top: 1.5rem; }
  .ahead h2 { font-size: var(--t-l); font-weight: 500; }
  .ahead > .note { margin-bottom: 1.25rem; }
  .ahead > .small { margin: .9rem 0 0; font-size: var(--t-xs); }
  main > .btn.quiet { margin-top: -1.25rem; }
</style>
