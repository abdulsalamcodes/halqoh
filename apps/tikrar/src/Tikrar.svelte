<script>
  import { onMount } from 'svelte'
  import AppSwitcher from '@maqsid/shared/AppSwitcher.svelte'
  import { TRACKS, runs, pageLabel, ayahLabel, pagesIn, minutes, dayWork, pagesOf, dateKey, LINES } from './engine.js'
  import { KEY, read, finishDay, check, toFile, fromFile } from './plan.js'
  import { amount, time } from './format.js'
  import Setup from './Setup.svelte'
  import Counter from './Counter.svelte'
  import Recite from './Recite.svelte'
  import Reader from './Reader.svelte'
  import Settings from './Settings.svelte'

  const BACKUP_EVERY = 7

  function load() {
    let raw = null
    try { raw = localStorage.getItem(KEY) } catch { return null }
    if (!raw) return null
    let plan = null
    try { plan = check(JSON.parse(raw)) } catch {}
    // Never overwrite progress we couldn't read: set it aside.
    if (!plan) try { localStorage.setItem(KEY + '_unreadable', raw) } catch {}
    return plan
  }

  let plan = $state.raw(load())
  let now = $state.raw(new Date())
  let open = $state(null) // 'new' | 'rabt' | 'review' | 'settings'
  let reader = $state.raw(null) // the Quran, on top of whatever is open
  let toast = $state('')
  let install = $state.raw(null)
  let picker
  let toastTimer

  const info = $derived(plan && read(plan, now))
  const work = $derived(info?.work)
  const tomorrow = $derived(info?.finishedToday ? dayWork(info.ends, info.day + 1) : null)
  const portion = $derived(work ? runs(work.fresh, info.order) : [])
  const backupDue = $derived(plan && plan.days.length - plan.backup >= BACKUP_EVERY)
  const learnedPages = $derived(info ? Math.round((info.learned / LINES) * 10) / 10 : 0)

  const steps = $derived(work ? [
    work.fresh && {
      id: 'new', ar: 'الحفظ', name: 'New portion', range: work.fresh, done: plan.today.count >= info.reps,
      state: plan.today.perfected ? `${plan.today.count} of ${info.reps}` : `Perfect it, then ×${info.reps}`,
    },
    work.rabt && { id: 'rabt', ar: 'الربط', name: 'Rabt', range: work.rabt, done: plan.today.rabt, state: 'Link it all in one sitting' },
    work.review && { id: 'review', ar: 'المراجعة', name: 'Muraja’ah', range: work.review, done: plan.today.review, state: 'Older portions, one sixth a day' },
  ].filter(Boolean) : [])
  const next = $derived(steps.find(s => !s.done)?.id)

  function say(text) {
    toast = text
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toast = '', 5000)
  }

  function save(p) {
    plan = p
    try { localStorage.setItem(KEY, JSON.stringify(p)) }
    catch { say('This browser is not saving your progress. Save a backup file before you close it.') }
  }
  const today = change => save({ ...plan, today: { ...plan.today, ...change } })

  function start(p) {
    save(p)
    window.scrollTo(0, 0)
    navigator.storage?.persist?.().catch(() => {})
  }

  function finish() {
    now = new Date()
    save(finishDay(plan, now))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function setSize(size) {
    if (size === plan.size) return
    // A different portion today means today's repetitions start again.
    if (plan.today.count && !confirm('This changes today’s portion, so its repetitions start again from 0. Change it?')) return
    save({ ...plan, size, today: { ...plan.today, perfected: false, count: 0 } })
  }

  function toggleWeak(p) {
    const weak = plan.weak.includes(p) ? plan.weak.filter(x => x !== p) : [...plan.weak, p].sort((a, b) => a - b)
    save({ ...plan, weak })
  }

  async function backup() {
    const stamped = { ...plan, backup: plan.days.length }
    const name = `tikrar-day-${plan.days.length}-${dateKey()}.json`
    const file = new File([toFile(stamped)], name, { type: 'application/json' })
    const touch = matchMedia('(pointer: coarse)').matches
    try {
      if (touch && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Tikrar backup' })
      else download(file, name)
    } catch (e) {
      if (e.name === 'AbortError') return // they closed the share menu: nothing was saved
      download(file, name)
    }
    save(stamped)
    say('Backup file made. Keep it somewhere other than this browser.')
  }

  function download(file, name) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  }

  async function restore(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    const p = fromFile(await file.text().catch(() => ''))
    if (!p) return say('That file is not a Tikrar backup.')
    if (plan?.days.length && !confirm(`Replace your progress here (${plan.days.length} days) with the backup (${p.days.length} days)?`)) return
    open = null
    save(p)
    say(`Restored. ${p.days.length} days completed.`)
  }

  function reset() {
    try { localStorage.removeItem(KEY) } catch {}
    plan = null
    open = null
    window.scrollTo(0, 0)
  }

  onMount(() => {
    const tick = () => { if (dateKey() !== dateKey(now)) now = new Date() }
    const other = e => { if (e.key === KEY || e.key === null) { plan = load(); open = null } }
    const canInstall = e => {
      e.preventDefault()
      install = () => { install = null; Promise.resolve(e.prompt()).catch(() => {}) }
    }
    const timer = setInterval(tick, 60000)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('storage', other)
    window.addEventListener('beforeinstallprompt', canInstall)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('storage', other)
      window.removeEventListener('beforeinstallprompt', canInstall)
    }
  })
</script>

<input bind:this={picker} type="file" accept=".json,application/json" hidden onchange={restore} />

{#if !plan}
  <Setup onread={() => reader = {}} onstart={start} onrestore={() => picker.click()} />
{:else}
  <main>
    <header class="top">
      <p class="brand"><b>Tikrar</b> <span lang="ar">تكرار</span></p>
      <button class="read" onclick={() => reader = {}}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.500C10 5 7 4.500 3 4.500v14c4 0 7 .5 9 2 2-1.500 5-2 9-2v-14c-4 0-7 .5-9 2zM12 6.500v14" /></svg> Read</button>
      <button class="round" aria-label="Your plan and backup" onclick={() => open = 'settings'}>
        <svg class="i" viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
      </button>
    </header>

    <section class="hero">
      <h1>Day {info.day}{info.finishedToday ? ' is complete' : ''}</h1>
      <p class="note">{TRACKS[plan.track].name} · {learnedPages} of {info.order.length} pages {plan.track === 'hifz' ? 'memorised' : 'mastered'}</p>
      <div class="progress" role="progressbar" aria-label="Pages finished" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round((info.learned / info.total) * 100)}>
        <span style="width:{(info.learned / info.total) * 100}%"></span>
      </div>
    </section>

    {#if info.finishedToday}
      <section class="rest">
        <p class="big">Alhamdulillah. Rest, and come back tomorrow.</p>
        <h2 class="mono label">Next, day {info.day + 1}</h2>
        <ul>
          {#if tomorrow.fresh}<li><span>New portion</span><b>{runs(tomorrow.fresh, info.order).map(pageLabel).join(', ')}</b></li>{/if}
          {#if tomorrow.rabt}<li><span>Rabt</span><b>{amount(tomorrow.rabt)}</b></li>{/if}
          {#if tomorrow.review}<li><span>Muraja’ah</span><b>{amount(tomorrow.review)}</b></li>{/if}
          <li><span>Time</span><b>about {time(minutes(tomorrow, info.reps))}</b></li>
        </ul>
        <p class="note">Miss a day and the plan waits for you here.</p>
      </section>
    {:else}
      <ol class="steps">
        {#each steps as s (s.id)}
          {@const r = runs(s.range, info.order)}
          <li class:done={s.done} class:next={s.id === next}>
            <button onclick={() => open = s.id}>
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
        <button class="btn" onclick={finish}>Finish day {info.day}</button>
      {:else}
        <p class="note time">About {time(minutes(work, info.reps))} in all{pagesOf(work.fresh) ? ', plus time to perfect the new portion' : ''}.</p>
      {/if}
    {/if}

    {#if backupDue}
      <section class="nudge">
        <p><b>Protect {plan.days.length} days of work.</b> Your progress is only in this browser.</p>
        <button class="btn quiet" onclick={backup}>Save a backup file</button>
      </section>
    {/if}

    {#if plan.weak.length}
      <section class="weak">
        <h2>Weak pages</h2>
        <p class="note">Give these extra time. Tap one when it is strong again.</p>
        <div>{#each plan.weak as p}<button aria-label="Page {p} is strong now" onclick={() => toggleWeak(p)}>Page {p} <svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>{/each}</div>
      </section>
    {/if}
  </main>

  {#if open === 'new' && work.fresh}
    <Counter {portion} reps={info.reps} count={plan.today.count} perfected={plan.today.perfected}
      onperfect={() => today({ perfected: true })} oncount={count => today({ count })}
      onlearn={() => reader = { mode: 'drill' }} onread={() => reader = { mode: plan.today.perfected ? 'count' : 'read' }} onclose={() => open = null} />
  {:else if open === 'rabt' && work.rabt}
    <Recite title="Rabt" hint="Recite all of this from memory, linked together, in one sitting." range={work.rabt} order={info.order}
      weak={plan.weak} done={plan.today.rabt} onread={pages => reader = { pages, title: 'Rabt' }} onweak={toggleWeak} ondone={() => { today({ rabt: !plan.today.rabt }); open = null }} onclose={() => open = null} />
  {:else if open === 'review' && work.review}
    <Recite title="Muraja’ah" hint="Today’s share of your older portions. You go through all of them every six days." range={work.review} order={info.order}
      weak={plan.weak} done={plan.today.review} onread={pages => reader = { pages, title: 'Muraja’ah' }} onweak={toggleWeak} ondone={() => { today({ review: !plan.today.review }); open = null }} onclose={() => open = null} />
  {:else if open === 'settings'}
    <Settings {plan} {info} {install} onsize={setSize} onbackup={backup} onrestore={() => picker.click()} onreset={reset} onclose={() => open = null} />
  {/if}
{/if}

{#if reader && open === 'new' && work?.fresh}
  <Reader mode={reader.mode} title="New portion" {portion} pages={pagesIn(work.fresh, info.order)}
    reps={info.reps} count={plan.today.count} oncount={count => today({ count })}
    onperfect={() => { today({ perfected: true }); reader = null }} onclose={() => reader = null} />
{:else if reader}
  <Reader pages={reader.pages} title={reader.title} onclose={() => reader = null} />
{/if}

<div class="toast" role="status">{#if toast}<p>{toast}</p>{/if}</div>
<AppSwitcher current="tikrar" />

<style>
  main { max-width: 560px; margin: 0 auto; padding: 1rem 1.25rem 7rem; }
  .top { display: flex; gap: .6rem; align-items: center; }
  .brand { flex: 1; }
  .read { min-height: 44px; display: flex; align-items: center; gap: .5rem; padding: 0 1rem; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--paper-raised); }
  .read svg { width: 18px; height: 18px; }
  .brand b { font-weight: 600; }
  .brand span { color: var(--ink-2); margin-left: .25rem; }

  .hero { padding: 1.75rem 0 1.5rem; }
  h1 { font-weight: 300; font-size: var(--t-2xl); letter-spacing: -.02em; line-height: 1.15; }
  .progress { height: 4px; margin-top: 1rem; border-radius: 4px; background: var(--line); overflow: hidden; }
  .progress span { display: block; height: 100%; background: var(--accent); transition: width .5s var(--ease); }

  .steps { list-style: none; margin-bottom: 1.25rem; }
  .steps li { border-bottom: 1px solid var(--line); }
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
  .rest li { display: flex; justify-content: space-between; gap: 1rem; padding: .75rem 0; border-bottom: 1px solid var(--line); }
  .rest li span { color: var(--ink-2); }
  .rest li b { font-weight: 500; text-align: right; }

  .nudge { margin-top: 2rem; padding: 1.1rem; display: grid; gap: .9rem; border-radius: var(--radius); background: var(--paper-sunken); }
  .nudge b { font-weight: 500; }
  .weak { margin-top: 2.25rem; }
  .weak h2 { font-size: 1rem; font-weight: 500; }
  .weak div { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .75rem; }
  .weak button { min-height: 44px; display: flex; align-items: center; gap: .5rem; padding: 0 .9rem; border-radius: 999px; background: #F1E3C6; border: 1px solid #D8BE8A; color: #5F4310; }
  .weak svg { width: 15px; height: 15px; }

  .toast { position: fixed; z-index: 200; left: 1rem; right: 1rem; bottom: calc(1.25rem + env(safe-area-inset-bottom)); display: grid; place-items: center; pointer-events: none; }
  .toast p { max-width: 420px; padding: .8rem 1.1rem; border-radius: var(--radius); background: var(--ink); color: var(--paper-raised); font-size: var(--t-s); }
</style>
