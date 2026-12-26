<script>
  import { onMount } from 'svelte'
  import AppSwitcher from '@maqsid/shared/AppSwitcher.svelte'
  import { TRACKS, runs, pagesIn, minutesLeft, dateKey } from './engine.js'
  import { KEY, read, finishDay, check, toFile, fromFile, newBook, withPlan, without, dayCount, suggestJuz } from './plan.js'
  import { time } from './format.js'
  import Masaar from './Masaar.svelte'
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
    let book = null
    try { book = check(JSON.parse(raw)) } catch {}
    // Never overwrite progress we couldn't read: set it aside.
    if (!book) try { localStorage.setItem(KEY + '_unreadable', raw) } catch {}
    return book
  }

  let book = $state.raw(load())
  let now = $state.raw(new Date())
  let open = $state.raw(null) // { track, step: 'new' | 'rabt' | 'review' } or { step: 'settings' }
  let adding = $state(false) // setting up a second masaar
  let reader = $state.raw(null) // the Quran, on top of whatever is open
  let toast = $state('')
  let install = $state.raw(null)
  let picker
  let toastTimer

  const all = $derived(book ? book.plans.map(plan => ({ plan, info: read(plan, now) })) : [])
  const duo = $derived(all.length > 1)
  const active = $derived(all.filter(m => !m.plan.paused))
  const allDone = $derived(active.length > 0 && active.every(m => m.info.finishedToday))
  const minsLeft = $derived(active.reduce((sum, { plan, info }) => sum + (info.finishedToday ? 0 : minutesLeft(info.work, info.reps, plan.today)), 0))
  const addable = $derived(all.length === 1 && suggestJuz(all[0].plan, now) ? Object.keys(TRACKS).find(t => t !== all[0].plan.track) : null)

  // The masaar whose step is open.
  const cur = $derived(open?.track ? all.find(m => m.plan.track === open.track) : null)
  const step = $derived(open?.step)
  const work = $derived(cur?.info.work)
  const portion = $derived(work ? runs(work.fresh, cur.info.order) : [])

  const days = $derived(book ? dayCount(book) : 0)
  const backupDue = $derived(book && days - book.backup >= BACKUP_EVERY)

  function say(text) {
    toast = text
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => toast = '', 5000)
  }

  function save(b) {
    book = b
    try { localStorage.setItem(KEY, JSON.stringify(b)) }
    catch { say('This browser is not saving your progress. Save a backup file before you close it.') }
  }
  const change = (plan, by) => save(withPlan(book, { ...plan, ...by }))
  const today = by => change(cur.plan, { today: { ...cur.plan.today, ...by } })

  function start(plan) {
    save(newBook(plan))
    window.scrollTo(0, 0)
    navigator.storage?.persist?.().catch(() => {})
  }

  function add(plan, first) {
    adding = false
    save(withPlan(withPlan(book, first), plan))
    window.scrollTo(0, 0)
  }

  function finish(plan) {
    now = new Date()
    save(withPlan(book, finishDay(plan, now)))
    if (!duo || allDone) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function setSize(plan, size) {
    if (size === plan.size) return
    // A different portion today means today's repetitions start again.
    if (plan.today.count && !confirm('This changes today’s portion, so its repetitions start again from 0. Change it?')) return
    change(plan, { size, today: { ...plan.today, perfected: false, count: 0 } })
  }

  function toggleWeak(p) {
    const weak = book.weak.includes(p) ? book.weak.filter(x => x !== p) : [...book.weak, p].sort((a, b) => a - b)
    save({ ...book, weak })
  }

  async function backup() {
    const stamped = { ...book, backup: days }
    const name = `tikrar-day-${days}-${dateKey()}.json`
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
    const b = fromFile(await file.text().catch(() => ''))
    if (!b) return say('That file is not a Tikrar backup.')
    if (days && !confirm(`Replace your progress here (${days} days) with the backup (${dayCount(b)} days)?`)) return
    open = null
    save(b)
    say(`Restored. ${dayCount(b)} days completed.`)
  }

  function remove(plan) {
    if (duo) save(without(book, plan.track))
    else {
      try { localStorage.removeItem(KEY) } catch {}
      book = null
    }
    open = null
    window.scrollTo(0, 0)
  }

  onMount(() => {
    const tick = () => { if (dateKey() !== dateKey(now)) now = new Date() }
    const other = e => { if (e.key === KEY || e.key === null) { book = load(); open = null; reader = null; adding = false } }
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

{#if !book}
  <Setup onread={() => reader = {}} onstart={start} onrestore={() => picker.click()} />
{:else if adding && addable}
  <Setup other={all[0].plan} onstart={add} oncancel={() => { adding = false; window.scrollTo(0, 0) }} />
{:else}
  <main>
    <header class="top">
      <p class="brand"><b>Tikrar</b> <span lang="ar">تكرار</span></p>
      <button class="read" onclick={() => reader = {}}><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.500C10 5 7 4.500 3 4.500v14c4 0 7 .5 9 2 2-1.500 5-2 9-2v-14c-4 0-7 .5-9 2zM12 6.500v14" /></svg> Read</button>
      <button class="round" aria-label="Your plan and backup" onclick={() => open = { step: 'settings' }}>
        <svg class="i" viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
      </button>
    </header>

    {#if duo}
      <section class="hero">
        <h1>{allDone ? 'Today is complete' : active.length ? 'Today' : 'Both are resting'}</h1>
        <p class="note">
          {#if allDone}Alhamdulillah. Rest, and come back tomorrow.
          {:else if active.length}About {time(minsLeft)} left{active.some(m => m.info.work.fresh && !m.info.finishedToday && !m.plan.today.perfected) ? ', plus time to perfect what is new' : ''}.
          {:else}Resume either one when you are ready.{/if}
        </p>
      </section>
    {/if}

    {#each all as { plan, info } (plan.track)}
      <Masaar {plan} {info} {duo} onopen={step => open = { track: plan.track, step }}
        onfinish={() => finish(plan)} onresume={() => change(plan, { paused: false })} />
    {/each}

    {#if addable}
      <button class="add" onclick={() => adding = true}>
        <svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        <span><b>Add a {TRACKS[addable].name} masaar</b>
          <span class="note">{addable === 'murajaah' ? 'Strengthen what you already know, alongside this one.' : 'Memorise something new, alongside this one.'}</span></span>
      </button>
    {/if}

    {#if backupDue}
      <section class="nudge">
        <p><b>Protect {days} days of work.</b> Your progress is only in this browser.</p>
        <button class="btn quiet" onclick={backup}>Save a backup file</button>
      </section>
    {/if}

    {#if book.weak.length}
      <section class="weak">
        <h2>Weak pages</h2>
        <p class="note">Give these extra time. Tap one when it is strong again.</p>
        <div>{#each book.weak as p}<button aria-label="Page {p} is strong now" onclick={() => toggleWeak(p)}>Page {p} <svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></button>{/each}</div>
      </section>
    {/if}
  </main>

  {#if step === 'new' && work?.fresh}
    <Counter {portion} reps={cur.info.reps} count={cur.plan.today.count} perfected={cur.plan.today.perfected}
      onperfect={() => today({ perfected: true })} oncount={count => today({ count })}
      onlearn={() => reader = { mode: 'drill' }} onread={() => reader = { mode: cur.plan.today.perfected ? 'count' : 'read' }} onclose={() => open = null} />
  {:else if step === 'rabt' && work?.rabt}
    <Recite title="Rabt" hint="Recite all of this from memory, linked together, in one sitting." range={work.rabt} order={cur.info.order}
      weak={book.weak} done={cur.plan.today.rabt} onread={pages => reader = { pages, title: 'Rabt' }} onweak={toggleWeak} ondone={() => { today({ rabt: !cur.plan.today.rabt }); open = null }} onclose={() => open = null} />
  {:else if step === 'review' && work?.review}
    <Recite title={duo ? 'Older portions' : 'Muraja’ah'} hint="Today’s share of your older portions. You go through all of them every six days." range={work.review} order={cur.info.order}
      weak={book.weak} done={cur.plan.today.review} onread={pages => reader = { pages, title: duo ? 'Older portions' : 'Muraja’ah' }} onweak={toggleWeak} ondone={() => { today({ review: !cur.plan.today.review }); open = null }} onclose={() => open = null} />
  {:else if step === 'settings'}
    <Settings masaar={all} {install} onsize={setSize} onpause={plan => change(plan, { paused: !plan.paused })}
      onbackup={backup} onrestore={() => picker.click()} onremove={remove} onclose={() => open = null} />
  {/if}
{/if}

{#if reader && step === 'new' && work?.fresh}
  <Reader mode={reader.mode} masaar={cur.plan.track} title="New portion" {portion} pages={pagesIn(work.fresh, cur.info.order)}
    reps={cur.info.reps} count={cur.plan.today.count} oncount={count => today({ count })}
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

  .hero { padding: 1.75rem 0 .75rem; }
  h1 { font-weight: 300; font-size: var(--t-2xl); letter-spacing: -.02em; line-height: 1.15; }

  .add { width: 100%; margin-top: 1.75rem; padding: 1rem; display: flex; align-items: center; gap: .9rem; text-align: left; background: none; border: 1px dashed var(--line-strong); border-radius: var(--radius); -webkit-tap-highlight-color: transparent; }
  .add:hover { border-color: var(--accent); }
  .add svg { flex: none; width: 20px; height: 20px; color: var(--accent-deep); }
  .add b { font-weight: 500; }
  .add .note { display: block; }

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
