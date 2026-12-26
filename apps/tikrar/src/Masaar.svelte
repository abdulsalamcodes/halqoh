<script>
  // One masaar on the Today screen: its progress, today's steps, and its finish.
  import { TRACKS, LINES, runs, pageLabel, ayahLabel, minutes, dayWork, pagesOf } from './engine.js'
  import { amount, time } from './format.js'

  // `duo`: another masaar shares the screen, so this one is a compact section.
  let { plan, info, duo = false, onopen, onfinish, onresume } = $props()

  const track = $derived(TRACKS[plan.track])
  const work = $derived(info.work)
  const tomorrow = $derived(info.finishedToday ? dayWork(info.ends, info.day + 1) : null)
  const learned = $derived(Math.round((info.learned / LINES) * 10) / 10)
  const steps = $derived([
    work.fresh && {
      id: 'new', ar: 'الحفظ', name: 'New portion', range: work.fresh, done: plan.today.count >= info.reps,
      state: plan.today.perfected ? `${plan.today.count} of ${info.reps}` : `Perfect it, then ×${info.reps}`,
    },
    work.rabt && { id: 'rabt', ar: 'الربط', name: 'Rabt', range: work.rabt, done: plan.today.rabt, state: 'Link it all in one sitting' },
    work.review && { id: 'review', ar: 'المراجعة', name: duo ? 'Older portions' : 'Muraja’ah', range: work.review, done: plan.today.review, state: 'Older portions, one sixth a day' },
  ].filter(Boolean))
  const next = $derived(steps.find(s => !s.done)?.id)
</script>

<section class="masaar" class:duo aria-label="{track.name} masaar">
  <header>
    {#if duo}
      <h2>{track.name} <span lang="ar">{track.ar}</span></h2>
      <p class="note">{plan.paused ? `Paused on day ${info.day}` : `Day ${info.day}${info.finishedToday ? ' is complete' : ''}`} · {learned} of {info.order.length} pages</p>
    {:else}
      <h1>Day {info.day}{info.finishedToday ? ' is complete' : ''}</h1>
      <p class="note">{track.name} · {learned} of {info.order.length} pages {plan.track === 'hifz' ? 'memorised' : 'mastered'}</p>
    {/if}
    <div class="progress" role="progressbar" aria-label="{track.name}, pages finished" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round((info.learned / info.total) * 100)}>
      <span style="width:{(info.learned / info.total) * 100}%"></span>
    </div>
  </header>

  {#if plan.paused}
    <button class="btn quiet" onclick={onresume}>Resume {track.name}</button>
  {:else if info.finishedToday}
    <div class="rest">
      {#if !duo}<p class="big">Alhamdulillah. Rest, and come back tomorrow.</p>{/if}
      <h3 class="mono label">Next, day {info.day + 1}</h3>
      <ul>
        {#if tomorrow.fresh}<li><span>New portion</span><b>{runs(tomorrow.fresh, info.order).map(pageLabel).join(', ')}</b></li>{/if}
        {#if tomorrow.rabt}<li><span>Rabt</span><b>{amount(tomorrow.rabt)}</b></li>{/if}
        {#if tomorrow.review}<li><span>{duo ? 'Older portions' : 'Muraja’ah'}</span><b>{amount(tomorrow.review)}</b></li>{/if}
        <li><span>Time</span><b>about {time(minutes(tomorrow, info.reps))}</b></li>
      </ul>
      {#if !duo}<p class="note">Miss a day and the plan waits for you here.</p>{/if}
    </div>
  {:else}
    <ol class="steps">
      {#each steps as s (s.id)}
        {@const r = runs(s.range, info.order)}
        <li class:done={s.done} class:next={s.id === next}>
          <button onclick={() => onopen(s.id)}>
            <span class="mark" aria-hidden="true">
              {#if s.done}<svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{/if}
            </span>
            <span class="body">
              <span class="name">{s.name} <span lang="ar">{s.ar}</span></span>
              <span class="where">{pageLabel(r[0])}{r.length > 1 ? ` + ${r.length - 1} more` : ''}</span>
              <span class="note">{s.id === 'new' ? ayahLabel(r[0]) : amount(s.range)}</span>
              <span class="state">{s.done ? 'Done' : s.state}</span>
            </span>
            <svg class="i go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </li>
      {/each}
    </ol>
    {#if info.ready}
      <button class="btn" onclick={onfinish}>Finish {duo ? `${track.name}, ` : ''}day {info.day}</button>
    {:else if !duo}
      <p class="note time">About {time(minutes(work, info.reps))} in all{pagesOf(work.fresh) ? ', plus time to perfect the new portion' : ''}.</p>
    {/if}
  {/if}
</section>

<style>
  header { padding: 1.75rem 0 1.5rem; }
  .duo { padding-bottom: 1.5rem; }
  .duo header { padding: 1rem 0 .75rem; }
  .duo + :global(.duo) { border-top: 1px solid var(--line-strong); padding-top: .5rem; }
  h1 { font-weight: 300; font-size: var(--t-2xl); letter-spacing: -.02em; line-height: 1.15; }
  h2 { font-weight: 500; font-size: var(--t-l); line-height: 1.35; }
  h2 [lang] { margin-left: .3rem; font-size: var(--t-s); font-weight: 400; color: var(--ink-2); }
  .progress { height: 4px; margin-top: 1rem; border-radius: 4px; background: var(--line); overflow: hidden; }
  .duo .progress { margin-top: .7rem; }
  .progress span { display: block; height: 100%; background: var(--accent); transition: width .5s var(--ease); }

  .steps { list-style: none; margin-bottom: 1.25rem; }
  .steps li { border-bottom: 1px solid var(--line); }
  .duo .steps li:last-child { border-bottom: 0; }
  .duo .steps { margin-bottom: .25rem; }
  .steps button { width: 100%; display: flex; gap: .9rem; align-items: flex-start; padding: 1.15rem 0; text-align: left; background: none; border: 0; -webkit-tap-highlight-color: transparent; }
  .mark { flex: none; width: 26px; height: 26px; margin-top: .1rem; border: 1.5px solid var(--line-strong); border-radius: 50%; display: grid; place-items: center; }
  .next .mark { border-color: var(--accent); box-shadow: 0 0 0 4px var(--accent-soft); }
  .done .mark { background: var(--accent); border-color: var(--accent); color: var(--paper-raised); }
  .mark svg { width: 15px; height: 15px; stroke-width: 2.5; }
  .body { flex: 1; min-width: 0; display: grid; gap: .1rem; }
  .name { font-size: var(--t-s); color: var(--ink-2); }
  .name [lang] { margin-left: .3rem; }
  .where { font-size: var(--t-l); font-weight: 500; line-height: 1.35; }
  .done .where { font-weight: 400; color: var(--ink-2); }
  .state { margin-top: .35rem; font-size: var(--t-s); color: var(--accent-deep); font-weight: 500; font-variant-numeric: tabular-nums; }
  .go { width: 20px; height: 20px; align-self: center; color: var(--ink-3); }
  .time { text-align: center; }

  .rest .big { font-size: var(--t-l); margin-bottom: 2rem; }
  .rest .label { font-weight: 400; margin-bottom: .5rem; }
  .rest ul { list-style: none; border-top: 1px solid var(--line-strong); margin-bottom: 1rem; }
  .duo .rest ul { border-top-color: var(--line); margin-bottom: 0; }
  .rest li { display: flex; justify-content: space-between; gap: 1rem; padding: .75rem 0; border-bottom: 1px solid var(--line); }
  .rest li span { color: var(--ink-2); }
  .rest li b { font-weight: 500; text-align: right; }
</style>
