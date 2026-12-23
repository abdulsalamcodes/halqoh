<script>
  // How long a day takes at key points in the plan, split by part.
  import { dayWork, minutes, pagesOf, MIN_PER_PAGE } from './engine.js'
  import { time } from './format.js'

  let { ends, reps, day = 0 } = $props()

  const rows = $derived.by(() => {
    const last = ends.length
    const points = [1, 10, 33, Math.round(last / 2), last]
    const days = [...new Set([...(day ? [day] : []), ...points.filter(n => n >= Math.max(day, 1) && n <= last)])].sort((a, b) => a - b)
    const list = days.map(n => {
      const w = dayWork(ends, n)
      return {
        n, total: minutes(w, reps),
        parts: [pagesOf(w.fresh) * reps, pagesOf(w.rabt), pagesOf(w.review)].map(p => p * MIN_PER_PAGE),
      }
    })
    const max = Math.max(...list.map(r => r.total))
    return list.map(r => ({ ...r, max }))
  })
</script>

<div class="forecast">
  <ul>
    {#each rows as r (r.n)}
      <li>
        <span class="day">{r.n === day ? 'Today' : `Day ${r.n}`}</span>
        <span class="bar" aria-hidden="true">
          {#each r.parts as p, i}{#if p}<i class="p{i}" style="width:{(p / r.max) * 100}%"></i>{/if}{/each}
        </span>
        <span class="t">{time(r.total)}</span>
      </li>
    {/each}
  </ul>
  <p class="key"><i class="p0"></i>New <i class="p1"></i>Rabt <i class="p2"></i>Muraja’ah</p>
</div>

<style>
  ul { list-style: none; display: grid; gap: .6rem; }
  li { display: grid; grid-template-columns: 4.6rem 1fr 6.2rem; align-items: center; gap: .6rem; font-size: var(--t-s); }
  .day { color: var(--ink-2); }
  .t { text-align: right; font-variant-numeric: tabular-nums; }
  .bar { display: flex; gap: 2px; height: 10px; }
  .bar i { border-radius: 3px; }
  .p0 { background: var(--accent-deep); }
  .p1 { background: #6F9E8A; }
  .p2 { background: #C9A765; }
  .key { display: flex; align-items: center; gap: .4rem; margin-top: .9rem; font-size: var(--t-xs); color: var(--ink-2); }
  .key i { width: 10px; height: 10px; border-radius: 3px; }
  .key i:not(:first-child) { margin-left: .7rem; }
</style>
