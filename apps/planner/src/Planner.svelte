<script>
  import AppSwitcher from '@maqsid/shared/AppSwitcher.svelte'
  import { onMount } from 'svelte'
  import {
    QURAN_PAGES, KINDS, HABIT_PRESETS, isAmount, goalTitle,
    key, parseKey, addDays, diffDays, fmtDate, findRamadan, endKey,
    dayIndex, baseDaily, doneTotal, todayPlan, rangeText, quranDetail,
    plannedRange, portionLine, dayScore, streak, overallProgress,
    loadPlan, savePlan, encodePlan, decodePlan, shareText, buildICS, uid,
  } from './lib.js'

  const RAMADAN = findRamadan()

  const ICONS = {
    quran:    ['M2 4h6a4 4 0 014 4v13a3 3 0 00-3-3H2z', 'M22 4h-6a4 4 0 00-4 4v13a3 3 0 013-3h7z'],
    book:     ['M4 19.5A2.5 2.5 0 016.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z'],
    tafsir:   ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z'],
    memorize: ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z'],
    habit:    ['M22 11.08V12a10 10 0 11-5.93-9.14', 'M22 4L12 14.01l-3-3'],
    calendar: ['M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z', 'M16 2v4M8 2v4M3 10h18'],
    print:    ['M6 9V2h12v7', 'M6 18H4a2 2 0 01-2-2v-5a2 2 0 012-2h16a2 2 0 012 2v5a2 2 0 01-2 2h-2', 'M6 14h12v8H6z'],
    share:    ['M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8', 'M16 6l-4-4-4 4', 'M12 2v13'],
    link:     ['M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71'],
    flame:    ['M8.5 14.5A2.5 2.5 0 0011 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 11-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 002.5 2.5z'],
    message:  ['M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z'],
    moon:     ['M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z'],
    plus:     ['M12 5v14M5 12h14'],
    minus:    ['M5 12h14'],
    check:    ['M5 12l5 5L20 7'],
    back:     ['M15 18l-6-6 6-6'],
    close:    ['M18 6L6 18M6 6l12 12'],
    edit:     ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z'],
    arrow:    ['M5 12h14M13 5l7 7-7 7'],
  }

  // ── State ──────────────────────────────────────────────────
  let plan    = $state(null)
  let draft   = $state(null)
  let sheet   = $state(null)   // 'goal' | 'calendar' | 'import' | 'menu'
  let editing = $state(null)   // goal being edited in the sheet
  let editIdx = $state(-1)
  let pending = $state(null)   // plan waiting to be imported
  let adjustId = $state(null)
  let remindAt = $state('05:30')
  let todayK  = $state(key(new Date()))
  let toastMsg = $state('')
  let ready   = $state(false)

  const view = $derived(draft ? 'build' : plan ? 'track' : 'welcome')

  // Tracking view derived values
  const idx       = $derived(plan ? dayIndex(plan, todayK) : 0)
  const before    = $derived(idx < 0)
  const after     = $derived(plan ? idx >= plan.days : false)
  const progress  = $derived(plan ? overallProgress(plan, todayK) : 0)
  const runDays   = $derived(plan ? streak(plan, todayK) : 0)
  const days      = $derived(plan ? Array.from({ length: plan.days }, (_, i) => {
    const k = key(addDays(parseKey(plan.start), i))
    return { i, k, score: i <= idx ? dayScore(plan, k) : 0, future: i > idx, today: i === idx }
  }) : [])
  const todayDone = $derived(plan && !before && !after ? dayScore(plan, todayK) === 1 : false)

  $effect(() => {
    if (ready) savePlan(plan ? $state.snapshot(plan) : null)
  })

  // ── Helpers ────────────────────────────────────────────────
  function toast(msg) {
    toastMsg = msg
    clearTimeout(toast.t)
    toast.t = setTimeout(() => { toastMsg = '' }, 2200)
  }

  function vibrate(p) { try { navigator.vibrate?.(p) } catch {} }

  const R = 34, C = 2 * Math.PI * R

  // ── Building ───────────────────────────────────────────────
  function newDraft(kind) {
    const base = { id: uid(), goals: [], log: {} }
    if (kind === 'ramadan') {
      draft = { ...base, name: `Ramadan ${RAMADAN.year}`, start: RAMADAN.start, days: RAMADAN.days, period: 'ramadan' }
    } else {
      draft = { ...base, name: 'My plan', start: todayK, days: 30, period: 'd30' }
    }
    window.scrollTo({ top: 0 })
  }

  function setPeriod(p) {
    draft.period = p
    if (p === 'ramadan') {
      draft.start = RAMADAN.start
      draft.days = RAMADAN.days
      if (!draft.name || draft.name === 'My plan') draft.name = `Ramadan ${RAMADAN.year}`
    } else {
      if (draft.start === RAMADAN.start && RAMADAN.start > todayK) draft.start = todayK
      draft.days = p === 'd40' ? 40 : p === 'd30' ? 30 : draft.days
      if (draft.name.startsWith('Ramadan')) draft.name = 'My plan'
    }
  }

  function setDays(n) {
    draft.days = Math.max(1, Math.min(365, n | 0))
    draft.period = draft.days === 30 ? 'd30' : draft.days === 40 ? 'd40' : 'custom'
  }

  function openGoal(kind, i = -1) {
    editIdx = i
    if (i >= 0) {
      editing = { ...$state.snapshot(draft.goals[i]) }
    } else {
      editing = {
        id: uid(), kind,
        title: '', times: 1, total: kind === 'quran' ? QURAN_PAGES : '',
        unit: KINDS[kind].unit, perDay: 1,
      }
    }
    sheet = 'goal'
  }

  const editValid = $derived.by(() => {
    if (!editing) return false
    if (editing.kind === 'quran') return editing.times >= 1
    if (editing.kind === 'habit') return editing.title.trim() && editing.perDay >= 1
    return Number(editing.total) > 0
  })

  const editPreview = $derived.by(() => {
    if (!editing || !draft) return null
    const g = { ...editing, total: editing.kind === 'quran' ? QURAN_PAGES * editing.times : Number(editing.total) || 0 }
    if (!isAmount(g)) return { big: g.perDay > 1 ? `×${g.perDay}` : '✓', small: 'every day' }
    if (!g.total) return null
    const per = baseDaily(g, draft.days)
    const out = { big: per, small: `${g.unit} a day` }
    if (g.kind === 'quran') {
      const juz = per / 20
      out.extra = `${juz >= 1 ? `≈ ${+juz.toFixed(1)} juz` : `≈ ${Math.round(juz * 20)} pages`} · ${Math.ceil(per / 5)} after each salah`
      if (per > 45) out.heavy = true
    } else if (per > 50) out.heavy = true
    return out
  })

  function saveGoal() {
    const g = { ...editing }
    if (g.kind === 'quran') g.total = QURAN_PAGES * g.times
    else if (g.kind !== 'habit') g.total = Number(g.total)
    g.title = (g.title || '').trim()
    if (editIdx >= 0) draft.goals[editIdx] = g
    else draft.goals.push(g)
    closeSheet()
  }

  function removeGoal() {
    draft.goals.splice(editIdx, 1)
    closeSheet()
  }

  function pickPreset(p) {
    editing.title = p.title
    editing.perDay = p.perDay
    editing.link = p.link
  }

  function startPlan() {
    const snap = $state.snapshot(draft)
    plan = snap
    draft = null
    window.scrollTo({ top: 0 })
    toast('Bismillah')
  }

  function editPlan() {
    draft = $state.snapshot(plan)
    sheet = null
    window.scrollTo({ top: 0 })
  }

  function cancelDraft() {
    draft = null
    window.scrollTo({ top: 0 })
  }

  function deletePlan() {
    if (!confirm('Delete this plan and its progress?')) return
    plan = null
    sheet = null
  }

  function closeSheet() {
    sheet = null
    editing = null
  }

  // ── Tracking ───────────────────────────────────────────────
  function setLog(g, v) {
    plan.log[g.id] ||= {}
    if (v > 0) plan.log[g.id][todayK] = v
    else delete plan.log[g.id][todayK]
  }

  function complete(g) {
    const t = todayPlan(plan, g, todayK)
    if (isAmount(g)) {
      setLog(g, t.met && t.todayDone > 0 ? 0 : t.target)
    } else if (g.perDay === 1) {
      setLog(g, t.todayDone ? 0 : 1)
    } else {
      if (t.todayDone >= g.perDay) return
      setLog(g, t.todayDone + 1)
    }
    const now = todayPlan(plan, g, todayK)
    vibrate(now.met ? [16, 40, 16] : 8)
    if (now.met && dayScore(plan, todayK) === 1) toast('Day complete · Alhamdulillah')
  }

  function nudge(g, d) {
    const t = todayPlan(plan, g, todayK)
    setLog(g, Math.max(0, t.todayDone + d))
  }

  function checkDate() {
    const k = key(new Date())
    if (k !== todayK) todayK = k
  }

  // ── Outlets ────────────────────────────────────────────────
  function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function addToCalendar() {
    const slug = plan.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan'
    download(`${slug}.ics`, buildICS($state.snapshot(plan), remindAt), 'text/calendar')
    sheet = null
    toast('Calendar file downloaded')
  }

  const pageUrl = () => `${location.origin}/`

  async function share() {
    const text = shareText(plan, pageUrl())
    if (navigator.share) {
      try { await navigator.share({ title: plan.name, text }); return } catch (e) { if (e.name === 'AbortError') return }
    }
    copy(text, 'Plan copied')
  }

  function whatsapp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText(plan, pageUrl()))}`, '_blank', 'noopener')
  }

  function backupLink() {
    copy(`${pageUrl()}#p=${encodePlan($state.snapshot(plan))}`, 'Link copied · open it on any device')
  }

  async function copy(text, msg) {
    try {
      await navigator.clipboard.writeText(text)
      toast(msg)
    } catch {
      prompt('Copy this:', text)
    }
  }

  function acceptImport() {
    plan = pending
    pending = null
    sheet = null
    toast('Plan imported')
  }

  onMount(() => {
    plan = loadPlan()
    ready = true

    if (location.hash.startsWith('#p=')) {
      try {
        const incoming = decodePlan(location.hash.slice(3))
        if (!plan) { plan = incoming; toast('Plan imported') }
        else { pending = incoming; sheet = 'import' }
      } catch {
        toast('That link could not be read')
      }
      history.replaceState(null, '', location.pathname)
    }

    document.addEventListener('visibilitychange', checkDate)
    const t = setInterval(checkDate, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', checkDate)
      clearInterval(t)
    }
  })
</script>

{#snippet icon(name, size = 20)}
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {#each ICONS[name] as d}<path {d} />{/each}
  </svg>
{/snippet}

<svelte:window onkeydown={e => { if (e.key === 'Escape' && sheet) closeSheet() }} />

<div class="page">
  <div class="glow" aria-hidden="true"></div>

  {#if !ready}
    <div class="boot"></div>

  <!-- ═══════════════ WELCOME ═══════════════ -->
  {:else if view === 'welcome'}
    <main class="wrap welcome">
      <section class="hadith">
        <p class="hadith-ar" lang="ar" dir="rtl">أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ</p>
        <p class="hadith-en">The most beloved deeds to Allah are the most consistent, even if small.</p>
        <p class="hadith-src">Bukhari &amp; Muslim</p>
      </section>

      <div class="starts">
        <button class="start-tile ramadan" onclick={() => newDraft('ramadan')}>
          <span class="tile-icon">{@render icon('moon', 22)}</span>
          <span class="tile-body">
            <strong>Ramadan {RAMADAN.year}</strong>
            <span>
              {#if RAMADAN.start <= todayK}
                Day {diffDays(parseKey(RAMADAN.start), parseKey(todayK)) + 1} of {RAMADAN.days}
              {:else}
                Starts ≈ {fmtDate(RAMADAN.start, { day: 'numeric', month: 'long' })}
              {/if}
            </span>
          </span>
          <span class="tile-arrow">{@render icon('arrow', 18)}</span>
        </button>
        <button class="start-tile" onclick={() => newDraft('any')}>
          <span class="tile-icon">{@render icon('calendar', 22)}</span>
          <span class="tile-body">
            <strong>Any period</strong>
            <span>30 days, 40 days, or your own</span>
          </span>
          <span class="tile-arrow">{@render icon('arrow', 18)}</span>
        </button>
      </div>

      <ol class="how">
        <li><span>1</span>Set a goal</li>
        <li><span>2</span>Get a small daily portion</li>
        <li><span>3</span>Show up every day</li>
      </ol>

      <p class="device-note">Saved on this device · no account needed</p>
    </main>

  <!-- ═══════════════ BUILD ═══════════════ -->
  {:else if view === 'build'}
    <header class="bar">
      <button class="round" onclick={cancelDraft} aria-label="Back">{@render icon('back')}</button>
      <span class="bar-title">{plan ? 'Edit plan' : 'New plan'}</span>
      <span class="round ghost-space"></span>
    </header>

    <main class="wrap build">
      <input class="name-input" bind:value={draft.name} aria-label="Plan name" maxlength="40" />

      <section class="block">
        <div class="chips" role="radiogroup" aria-label="Period">
          <button class="chip" class:on={draft.period === 'ramadan'} onclick={() => setPeriod('ramadan')}>
            {@render icon('moon', 15)} Ramadan
          </button>
          <button class="chip" class:on={draft.period === 'd30'} onclick={() => setPeriod('d30')}>30 days</button>
          <button class="chip" class:on={draft.period === 'd40'} onclick={() => setPeriod('d40')}>40 days</button>
          <button class="chip" class:on={draft.period === 'custom'} onclick={() => setPeriod('custom')}>Custom</button>
        </div>

        <div class="period-row">
          <label class="field">
            <span>Starts</span>
            <input type="date" bind:value={draft.start} onchange={() => { if (draft.period === 'ramadan') draft.period = 'custom' }} />
          </label>
          <div class="field">
            <span>Days</span>
            <div class="stepper">
              <button onclick={() => setDays(draft.days - 1)} aria-label="Fewer days">{@render icon('minus', 16)}</button>
              <input type="text" inputmode="numeric" value={draft.days} onchange={e => setDays(+e.currentTarget.value)} aria-label="Number of days" />
              <button onclick={() => setDays(draft.days + 1)} aria-label="More days">{@render icon('plus', 16)}</button>
            </div>
          </div>
        </div>
        <p class="period-end">Ends {fmtDate(endKey(draft), { weekday: 'short', day: 'numeric', month: 'short' })}</p>
      </section>

      <section class="block">
        <h2 class="label">Goals</h2>

        {#if draft.goals.length}
          <ul class="goal-list">
            {#each draft.goals as g, i (g.id)}
              <li>
                <button class="goal-row" onclick={() => openGoal(g.kind, i)} style="--c:{KINDS[g.kind].color}">
                  <span class="g-icon">{@render icon(g.kind, 18)}</span>
                  <span class="g-name">{goalTitle(g)}</span>
                  <span class="g-rate">
                    {#if isAmount(g)}
                      <strong>{baseDaily(g, draft.days)}</strong> {g.unit}/day
                    {:else}
                      <strong>{g.perDay > 1 ? `×${g.perDay}` : '✓'}</strong> daily
                    {/if}
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}

        <div class="add-grid">
          {#each Object.entries(KINDS) as [k, meta]}
            <button class="add-tile" style="--c:{meta.color}" onclick={() => openGoal(k)} aria-label="Add {meta.label}">
              <span class="g-icon">{@render icon(k, 20)}</span>
              <span>{meta.label}</span>
              <span class="add-plus">{@render icon('plus', 14)}</span>
            </button>
          {/each}
        </div>
      </section>

      <div class="cta-dock">
        <button class="cta" disabled={!draft.goals.length} onclick={startPlan}>
          {plan ? 'Save plan' : 'Start plan'}
        </button>
      </div>
    </main>

  <!-- ═══════════════ TRACK ═══════════════ -->
  {:else}
    <header class="bar">
      <span class="round ghost-space"></span>
      <span class="bar-title">{plan.name}</span>
      <button class="round" onclick={() => sheet = 'menu'} aria-label="Plan options">{@render icon('edit', 18)}</button>
    </header>

    <main class="wrap track">
      <!-- Summary -->
      <section class="summary">
        <div class="ring">
          <svg viewBox="0 0 80 80">
            <circle cx="40" cy="40" r={R} class="ring-bg" />
            <circle cx="40" cy="40" r={R} class="ring-fg" stroke-dasharray={C} stroke-dashoffset={C * (1 - progress)} />
          </svg>
          <div class="ring-in"><strong>{Math.round(progress * 100)}</strong><span>%</span></div>
        </div>
        <div class="sum-text">
          {#if before}
            <p class="sum-day">Starts in {-idx} {-idx === 1 ? 'day' : 'days'}</p>
            <p class="sum-sub">{fmtDate(plan.start, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          {:else if after}
            <p class="sum-day">Plan complete</p>
            <p class="sum-sub">{plan.days} days · may Allah accept it</p>
          {:else}
            <p class="sum-day">Day {idx + 1} <span>of {plan.days}</span></p>
            <p class="streak" class:hot={runDays > 0}>
              {@render icon('flame', 16)}
              {runDays} {runDays === 1 ? 'day' : 'days'} in a row
            </p>
          {/if}
        </div>
      </section>

      <!-- Today -->
      {#if !after}
        <section class="block">
          <h2 class="label">
            {before ? 'Day 1' : 'Today'}
            {#if todayDone}<span class="all-done">{@render icon('check', 14)} Complete</span>{/if}
          </h2>

          <ul class="today">
            {#each plan.goals as g (g.id)}
              {@const t = todayPlan(plan, g, before ? plan.start : todayK)}
              {@const color = KINDS[g.kind].color}
              <li class="task" class:met={!before && t.met} style="--c:{color}">
                <div class="task-main">
                  <span class="g-icon">{@render icon(g.kind, 18)}</span>
                  <div class="task-text">
                    <p class="task-name">
                      {goalTitle(g)}
                      {#if g.link}<a class="task-link" href={g.link}>Open</a>{/if}
                    </p>
                    {#if isAmount(g)}
                      {#if t.finished}
                        <p class="task-portion">Completed</p>
                      {:else}
                        <p class="task-portion">{rangeText(g, t.from, t.to)}</p>
                        <p class="task-meta">
                          {#if g.kind === 'quran'}
                            {@const q = quranDetail(t.from, t.to)}
                            {q.juz}{g.times > 1 ? ` · Khatm ${q.khatm}` : ''} · {Math.ceil(t.target / 5)} per salah
                          {:else}
                            {t.target} {g.unit}
                          {/if}
                        </p>
                      {/if}
                    {:else if g.perDay > 1}
                      <p class="task-portion">{t.todayDone} <span class="of">/ {g.perDay}</span></p>
                    {/if}
                  </div>

                  <button
                    class="tick"
                    class:counter={!isAmount(g) && g.perDay > 1}
                    disabled={before || (isAmount(g) && t.finished && !t.todayDone)}
                    onclick={() => complete(g)}
                    aria-label={t.met ? 'Mark not done' : 'Mark done'}
                    aria-pressed={t.met}
                  >
                    {#if !isAmount(g) && g.perDay > 1 && !t.met}
                      {@render icon('plus', 22)}
                    {:else}
                      {@render icon('check', 22)}
                    {/if}
                  </button>
                </div>

                {#if !before && (isAmount(g) || g.perDay > 1)}
                  {#if adjustId === g.id}
                    <div class="adjust">
                      <span>Logged today</span>
                      <div class="stepper small">
                        <button onclick={() => nudge(g, -1)} aria-label="Less">{@render icon('minus', 14)}</button>
                        <output>{t.todayDone}</output>
                        <button onclick={() => nudge(g, 1)} aria-label="More">{@render icon('plus', 14)}</button>
                      </div>
                      <button class="text-btn" onclick={() => adjustId = null}>Done</button>
                    </div>
                  {:else}
                    <button class="adjust-open" onclick={() => adjustId = g.id}>
                      {#if isAmount(g)}
                        {t.todayDone ? `${t.todayDone} ${g.unit} logged` : 'Log a different amount'}
                      {:else}
                        Adjust
                      {/if}
                    </button>
                  {/if}
                {/if}

                {#if isAmount(g)}
                  <div class="task-bar" aria-hidden="true"><span style="width:{(doneTotal(plan, g) / g.total) * 100}%"></span></div>
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      <!-- Consistency grid -->
      <section class="block">
        <h2 class="label">Consistency</h2>
        <div class="grid" style="--cols:10">
          {#each days as d (d.k)}
            <div
              class="cell"
              class:future={d.future}
              class:today={d.today}
              class:full={d.score === 1}
              style="--s:{d.score}"
              title="{fmtDate(d.k)} · Day {d.i + 1}"
            >{d.i + 1}</div>
          {/each}
        </div>
      </section>

      <!-- Outlets -->
      <section class="block">
        <h2 class="label">Keep it with you</h2>
        <div class="outlets">
          <button class="outlet" onclick={() => sheet = 'calendar'}>{@render icon('calendar')}<span>Calendar</span></button>
          <button class="outlet" onclick={() => window.print()}>{@render icon('print')}<span>Print</span></button>
          <button class="outlet" onclick={share}>{@render icon('share')}<span>Share</span></button>
          <button class="outlet" onclick={whatsapp}>{@render icon('message')}<span>WhatsApp</span></button>
        </div>
        <button class="backup" onclick={backupLink}>
          {@render icon('link', 16)} Copy link to open on another device
        </button>
      </section>

      {#if after}
        <button class="cta" onclick={() => { plan = null }}>Plan something new</button>
      {/if}
    </main>

    <!-- Printable tracker -->
    <div class="print-sheet" aria-hidden="true">
      <h1>{plan.name}</h1>
      <p>{fmtDate(plan.start, { day: 'numeric', month: 'long', year: 'numeric' })} – {fmtDate(endKey(plan), { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      <table>
        <thead>
          <tr><th>Day</th>{#each plan.goals as g}<th>{goalTitle(g)}</th>{/each}</tr>
        </thead>
        <tbody>
          {#each Array(plan.days) as _, i}
            <tr>
              <td><strong>{i + 1}</strong> <small>{fmtDate(key(addDays(parseKey(plan.start), i)))}</small></td>
              {#each plan.goals as g}
                {@const r = isAmount(g) ? plannedRange(g, plan.days, i) : null}
                <td><span class="box"></span>{isAmount(g) ? (r ? rangeText(g, r.from, r.to) : '—') : (g.perDay > 1 ? `×${g.perDay}` : '')}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="print-foot">أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ · Halqah</p>
    </div>
  {/if}

  <!-- ═══════════════ SHEETS ═══════════════ -->
  {#if sheet}
    <div class="overlay" onclick={closeSheet} role="presentation">
      <div class="sheet" onclick={e => e.stopPropagation()} role="dialog" aria-modal="true" tabindex="-1">
        <div class="grab"></div>

        {#if sheet === 'goal' && editing}
          <div class="sheet-head" style="--c:{KINDS[editing.kind].color}">
            <span class="g-icon">{@render icon(editing.kind, 18)}</span>
            <h3>{KINDS[editing.kind].label}</h3>
            <button class="round small" onclick={closeSheet} aria-label="Close">{@render icon('close', 16)}</button>
          </div>

          {#if editing.kind === 'quran'}
            <div class="field-row">
              <span>Complete it</span>
              <div class="stepper">
                <button onclick={() => editing.times = Math.max(1, editing.times - 1)} aria-label="Fewer">{@render icon('minus', 16)}</button>
                <output>{editing.times}×</output>
                <button onclick={() => editing.times = Math.min(10, editing.times + 1)} aria-label="More">{@render icon('plus', 16)}</button>
              </div>
            </div>
          {:else if editing.kind === 'habit'}
            <div class="presets">
              {#each HABIT_PRESETS as p}
                <button class="chip" class:on={editing.title === p.title} onclick={() => pickPreset(p)}>{p.title}</button>
              {/each}
            </div>
            <input class="text-input" bind:value={editing.title} placeholder="Or name your own" maxlength="40" />
            <div class="field-row">
              <span>Times a day</span>
              <div class="stepper">
                <button onclick={() => editing.perDay = Math.max(1, editing.perDay - (editing.perDay > 10 ? 10 : 1))} aria-label="Fewer">{@render icon('minus', 16)}</button>
                <output>{editing.perDay}</output>
                <button onclick={() => editing.perDay = Math.min(1000, editing.perDay + (editing.perDay >= 10 ? 10 : 1))} aria-label="More">{@render icon('plus', 16)}</button>
              </div>
            </div>
          {:else}
            <input
              class="text-input"
              bind:value={editing.title}
              maxlength="50"
              placeholder={editing.kind === 'tafsir' ? 'Tafsir as-Sa‘di' : editing.kind === 'memorize' ? 'Juz ‘Amma' : 'Riyad as-Salihin'}
            />
            {#if editing.kind === 'memorize'}
              <div class="chips small">
                {#each ['ayat', 'pages', 'hadith'] as u}
                  <button class="chip" class:on={editing.unit === u} onclick={() => editing.unit = u}>{u}</button>
                {/each}
              </div>
            {/if}
            <div class="field-row">
              <span>Total {editing.unit}</span>
              <input class="num-input" type="text" inputmode="numeric" bind:value={editing.total} placeholder="0" />
            </div>
          {/if}

          {#if editPreview}
            <div class="preview" class:heavy={editPreview.heavy} style="--c:{KINDS[editing.kind].color}">
              <strong>{editPreview.big}</strong>
              <span>{editPreview.small}</span>
              {#if editPreview.extra}<em>{editPreview.extra}</em>{/if}
              {#if editPreview.heavy}<p class="heavy-note">A lighter goal you keep beats a heavy one you drop.</p>{/if}
            </div>
          {/if}

          <div class="sheet-actions">
            {#if editIdx >= 0}<button class="text-btn danger" onclick={removeGoal}>Remove</button>{/if}
            <button class="cta" disabled={!editValid} onclick={saveGoal}>{editIdx >= 0 ? 'Save' : 'Add'}</button>
          </div>

        {:else if sheet === 'calendar'}
          <h3 class="sheet-title">Daily reminder</h3>
          <p class="sheet-sub">One event per day with that day's portion. Opens in Google, Apple or Outlook calendar.</p>
          <div class="field-row">
            <span>Remind me at</span>
            <input class="time-input" type="time" bind:value={remindAt} />
          </div>
          <button class="cta" onclick={addToCalendar}>{@render icon('calendar', 18)} Add to calendar</button>

        {:else if sheet === 'menu'}
          <h3 class="sheet-title">{plan.name}</h3>
          <div class="menu">
            <button onclick={editPlan}>{@render icon('edit', 18)} Edit plan</button>
            <button onclick={backupLink}>{@render icon('link', 18)} Copy device link</button>
            <button class="danger" onclick={deletePlan}>{@render icon('close', 18)} Delete plan</button>
          </div>

        {:else if sheet === 'import' && pending}
          <h3 class="sheet-title">Replace your plan?</h3>
          <p class="sheet-sub">This link holds “{pending.name}”. Your current plan on this device will be replaced.</p>
          <div class="sheet-actions">
            <button class="text-btn" onclick={() => { pending = null; closeSheet() }}>Keep mine</button>
            <button class="cta" onclick={acceptImport}>Replace</button>
          </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if toastMsg}
    <div class="toast" role="status">{toastMsg}</div>
  {/if}

  <!-- ── APP SWITCHER ── -->
  {#if view !== 'build'}
    <AppSwitcher current="planner" />
  {/if}
</div>

<style>
  .page {
    position: relative;
    min-height: 100dvh;
    background: var(--paper);
    --text-2: rgba(24, 32, 28, 0.6);
    --text-3: rgba(24, 32, 28, 0.4);
    --card: var(--paper-raised);
  }
  .glow {
    position: fixed; top: -180px; left: 50%; transform: translateX(-50%);
    width: 520px; height: 420px; border-radius: 50%;
    background: radial-gradient(circle, rgba(46, 106, 85, 0.16), transparent 65%);
    pointer-events: none; z-index: 0;
  }
  .boot { height: 100dvh; }

  .wrap {
    position: relative; z-index: 1;
    max-width: 560px; margin: 0 auto;
    padding: 1.25rem 1rem 8rem;
  }

  /* ── Shared bits ── */
  .label {
    display: flex; align-items: center; gap: .6rem;
    font-size: .72rem; font-weight: 600; letter-spacing: .12em; text-transform: uppercase;
    color: var(--text-3); margin-bottom: .75rem;
  }
  .block { margin-top: 1.75rem; }
  .g-icon {
    width: 38px; height: 38px; flex-shrink: 0;
    display: grid; place-items: center; border-radius: 12px;
    color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent);
  }
  .round {
    width: 40px; height: 40px; flex-shrink: 0;
    display: grid; place-items: center; border-radius: 50%;
    border: 1px solid var(--line); background: rgba(24, 32, 28, 0.04); color: var(--ink);
  }
  .round.small { width: 32px; height: 32px; }
  .ghost-space { visibility: hidden; }
  .chip {
    display: inline-flex; align-items: center; gap: .35rem;
    padding: .55rem .95rem; border-radius: 999px;
    border: 1px solid var(--line); background: rgba(24, 32, 28, 0.03);
    color: var(--text-2); font-size: .82rem; font-weight: 500;
    transition: all .2s;
  }
  .chip.on { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 45%, transparent); background: var(--accent-soft); }
  .chips { display: flex; flex-wrap: wrap; gap: .5rem; }
  .chips.small .chip { padding: .4rem .8rem; font-size: .78rem; text-transform: capitalize; }

  .stepper {
    display: flex; align-items: center;
    border: 1px solid var(--line); border-radius: 12px; overflow: hidden;
    background: rgba(24, 32, 28, 0.03);
  }
  .stepper button {
    width: 40px; height: 40px; display: grid; place-items: center;
    border: none; background: none; color: var(--ink);
  }
  .stepper button:active { background: rgba(24, 32, 28, 0.08); }
  .stepper input, .stepper output {
    width: 3.2rem; text-align: center; border: none; background: none;
    color: var(--ink); font-size: .95rem; font-weight: 600; font-variant-numeric: tabular-nums;
  }
  .stepper.small button { width: 34px; height: 34px; }
  .stepper.small output { width: 2.6rem; font-size: .9rem; }

  .cta {
    width: 100%; min-height: 54px;
    display: inline-flex; align-items: center; justify-content: center; gap: .5rem;
    border: none; border-radius: 16px;
    background: linear-gradient(135deg, #2E6A55, var(--accent));
    color: #F4F1EA; font-weight: 600; font-size: .95rem;
    box-shadow: 0 10px 30px rgba(46, 106, 85, 0.25);
    transition: transform .15s, opacity .2s;
  }
  .cta:active:not(:disabled) { transform: scale(.98); }
  .cta:disabled { opacity: .35; box-shadow: none; cursor: default; }
  .text-btn { border: none; background: none; color: var(--text-2); font-size: .85rem; font-weight: 500; padding: .5rem; }
  .danger { color: #A33A2C !important; }

  /* ── Bar ── */
  .bar {
    position: sticky; top: 0; z-index: 20;
    display: flex; align-items: center; gap: .75rem;
    padding: .75rem 1rem;
    background: rgba(251, 250, 246, 0.75);
    -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px);
    border-bottom: 1px solid var(--line);
  }
  .bar-title {
    flex: 1; text-align: center;
    font-family: 'IBM Plex Sans', sans-serif; font-size: 1.05rem; font-weight: 500;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }

  /* ── Welcome ── */
  .welcome { padding-top: 3rem; }
  .hadith { text-align: center; padding: 1rem .5rem 2rem; }
  .hadith-ar {
    font-family: var(--font-ar); font-size: clamp(1.7rem, 7vw, 2.2rem); font-weight: 500;
    line-height: 1.9; color: var(--ink); text-wrap: balance;
    background: linear-gradient(180deg, #18201C, #4B544E);
    -webkit-background-clip: text; background-clip: text; color: transparent;
  }
  .hadith-en {
    margin: .75rem auto 0; max-width: 22rem;
    font-family: 'IBM Plex Sans', sans-serif; font-style: italic; font-weight: 300;
    font-size: 1.02rem; line-height: 1.55; color: rgba(24, 32, 28, 0.8);
  }
  .hadith-src { margin-top: .5rem; font-size: .7rem; letter-spacing: .12em; text-transform: uppercase; color: var(--accent); }

  .starts { display: flex; flex-direction: column; gap: .75rem; }
  .start-tile {
    display: flex; align-items: center; gap: .9rem;
    padding: 1.1rem; border-radius: 20px; text-align: left;
    background: var(--card); border: 1px solid var(--line); color: var(--ink);
    transition: transform .15s, border-color .2s;
  }
  .start-tile:active { transform: scale(.985); }
  .start-tile:hover { border-color: rgba(24, 32, 28, 0.18); }
  .start-tile.ramadan {
    background: linear-gradient(135deg, rgba(46, 106, 85, 0.18), rgba(46, 106, 85, 0.1) 70%), var(--card);
    border-color: rgba(46, 106, 85, 0.3);
  }
  .tile-icon {
    width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center;
    background: rgba(24, 32, 28, 0.06); color: var(--accent);
  }
  .ramadan .tile-icon { background: var(--accent); color: #F4F1EA; }
  .tile-body { flex: 1; display: flex; flex-direction: column; gap: .15rem; }
  .tile-body strong { font-size: 1.02rem; font-weight: 600; }
  .tile-body span { font-size: .8rem; color: var(--text-2); }
  .tile-arrow { color: var(--text-3); }

  .how { list-style: none; display: flex; justify-content: space-between; gap: .5rem; margin-top: 2.25rem; }
  .how li {
    flex: 1; display: flex; flex-direction: column; align-items: center; gap: .5rem;
    font-size: .74rem; color: var(--text-2); text-align: center; line-height: 1.35;
  }
  .how span {
    width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center;
    border: 1px solid rgba(46, 106, 85, 0.35); color: var(--accent); font-size: .78rem; font-weight: 600;
  }
  .device-note { margin-top: 2.25rem; text-align: center; font-size: .72rem; color: var(--text-3); }

  /* ── Build ── */
  .name-input {
    width: 100%; border: none; background: none; color: var(--ink);
    font-family: 'IBM Plex Sans', sans-serif; font-size: 1.9rem; font-weight: 500;
    letter-spacing: -.02em; padding: .25rem 0; outline: none;
    border-bottom: 1px dashed transparent;
  }
  .name-input:focus { border-bottom-color: var(--line); }
  .period-row { display: flex; gap: .75rem; margin-top: 1rem; }
  .field { flex: 1; display: flex; flex-direction: column; gap: .4rem; }
  .field > span { font-size: .72rem; color: var(--text-3); }
  .field input[type=date] {
    height: 42px; padding: 0 .75rem; border-radius: 12px;
    border: 1px solid var(--line); background: rgba(24, 32, 28, 0.03);
    color: var(--ink); font-size: .9rem; color-scheme: dark;
  }
  .period-end { margin-top: .6rem; font-size: .78rem; color: var(--text-3); }

  .goal-list { list-style: none; display: flex; flex-direction: column; gap: .5rem; margin-bottom: .9rem; }
  .goal-row {
    width: 100%; display: flex; align-items: center; gap: .8rem;
    padding: .7rem .85rem .7rem .7rem; border-radius: 16px; text-align: left;
    background: var(--card); border: 1px solid var(--line); color: var(--ink);
    animation: rise .35s ease both;
  }
  .g-name { flex: 1; font-size: .92rem; font-weight: 500; }
  .g-rate { font-size: .76rem; color: var(--text-2); white-space: nowrap; }
  .g-rate strong { color: var(--c); font-size: .95rem; }

  .add-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: .5rem; }
  .add-tile {
    position: relative;
    display: flex; flex-direction: column; align-items: center; gap: .5rem;
    padding: .95rem .5rem .8rem; border-radius: 16px;
    border: 1px dashed rgba(24, 32, 28, 0.12); background: rgba(24, 32, 28, 0.02);
    color: var(--text-2); font-size: .78rem; font-weight: 500;
    transition: all .2s;
  }
  .add-tile:hover { border-color: color-mix(in srgb, var(--c) 50%, transparent); color: var(--ink); }
  .add-tile:active { transform: scale(.97); }
  .add-plus { position: absolute; top: 8px; right: 8px; color: var(--text-3); }

  .cta-dock {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 30;
    padding: 1rem 1rem calc(1rem + env(safe-area-inset-bottom));
    background: linear-gradient(180deg, transparent, var(--paper) 35%);
  }
  .cta-dock .cta { max-width: 528px; margin: 0 auto; display: flex; }

  /* ── Track ── */
  .summary {
    display: flex; align-items: center; gap: 1.1rem;
    padding: 1.1rem; border-radius: 22px;
    background: linear-gradient(135deg, rgba(46, 106, 85, 0.12), rgba(24, 32, 28, 0.02)), var(--card);
    border: 1px solid var(--line);
  }
  .ring { position: relative; width: 84px; height: 84px; flex-shrink: 0; }
  .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .ring-bg { fill: none; stroke: rgba(24, 32, 28, 0.08); stroke-width: 7; }
  .ring-fg {
    fill: none; stroke: var(--accent); stroke-width: 7; stroke-linecap: round;
    transition: stroke-dashoffset .7s cubic-bezier(.4,0,.2,1);
    filter: drop-shadow(0 0 6px rgba(46, 106, 85, 0.5));
  }
  .ring-in { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
  .ring-in strong { font-size: 1.45rem; font-weight: 600; }
  .ring-in span { font-size: .75rem; color: var(--text-2); margin-top: .35rem; }
  .sum-day { font-family: 'IBM Plex Sans', sans-serif; font-size: 1.5rem; font-weight: 500; letter-spacing: -.01em; }
  .sum-day span { font-size: 1rem; color: var(--text-3); }
  .sum-sub { margin-top: .2rem; font-size: .8rem; color: var(--text-2); }
  .streak {
    display: inline-flex; align-items: center; gap: .35rem; margin-top: .4rem;
    font-size: .8rem; font-weight: 500; color: var(--text-3);
  }
  .streak.hot { color: var(--accent); }

  .all-done {
    display: inline-flex; align-items: center; gap: .25rem;
    padding: .15rem .5rem; border-radius: 999px;
    background: var(--accent-soft); color: var(--accent); letter-spacing: .04em;
  }

  .today { list-style: none; display: flex; flex-direction: column; gap: .65rem; }
  .task {
    position: relative; overflow: hidden;
    padding: .9rem .9rem .85rem; border-radius: 18px;
    background: var(--card); border: 1px solid var(--line);
    transition: border-color .3s, background .3s;
  }
  .task.met {
    border-color: color-mix(in srgb, var(--c) 35%, transparent);
    background: linear-gradient(135deg, color-mix(in srgb, var(--c) 10%, transparent), transparent 70%), var(--card);
  }
  .task-main { display: flex; align-items: center; gap: .8rem; }
  .task-text { flex: 1; min-width: 0; }
  .task-name { display: flex; align-items: center; gap: .5rem; font-size: .8rem; color: var(--text-2); font-weight: 500; }
  .task-link { font-size: .72rem; color: var(--c); text-decoration: underline; text-underline-offset: 2px; }
  .task-portion { font-size: 1.12rem; font-weight: 600; margin-top: .1rem; color: var(--ink); }
  .task-portion .of { font-size: .85rem; color: var(--text-3); font-weight: 500; }
  .task-meta { font-size: .74rem; color: var(--text-3); margin-top: .15rem; }
  .task.met .task-portion { color: color-mix(in srgb, var(--ink) 70%, var(--c)); }

  .tick {
    width: 52px; height: 52px; flex-shrink: 0; border-radius: 50%;
    display: grid; place-items: center;
    border: 2px solid color-mix(in srgb, var(--c) 45%, transparent);
    background: transparent; color: color-mix(in srgb, var(--c) 70%, transparent);
    -webkit-tap-highlight-color: transparent; touch-action: manipulation;
    transition: all .25s cubic-bezier(.4,1.4,.5,1);
  }
  .tick:active:not(:disabled) { transform: scale(.9); }
  .task.met .tick {
    background: var(--c); border-color: var(--c); color: #F4F1EA;
    box-shadow: 0 6px 20px color-mix(in srgb, var(--c) 40%, transparent);
    animation: popIn .35s ease;
  }
  .tick:disabled { opacity: .35; cursor: default; }

  .adjust-open {
    margin: .55rem 0 0 calc(38px + .8rem);
    border: none; background: none; padding: 0;
    font-size: .74rem; color: var(--text-3); text-decoration: underline; text-underline-offset: 3px;
  }
  .adjust {
    display: flex; align-items: center; gap: .75rem;
    margin: .7rem 0 0 calc(38px + .8rem);
    font-size: .76rem; color: var(--text-2);
  }
  .task-bar { position: absolute; left: 0; right: 0; bottom: 0; height: 3px; background: rgba(24, 32, 28, 0.04); }
  .task-bar span { display: block; height: 100%; background: var(--c); transition: width .5s ease; }

  .grid { display: grid; grid-template-columns: repeat(var(--cols), 1fr); gap: 6px; }
  .cell {
    aspect-ratio: 1; border-radius: 8px;
    display: grid; place-items: center;
    font-size: .62rem; font-weight: 500; color: var(--text-3);
    background: color-mix(in srgb, var(--accent) calc(var(--s) * 85%), rgba(24, 32, 28, 0.05));
    transition: background .4s;
  }
  .cell.full { color: #F4F1EA; font-weight: 600; }
  .cell.future { background: transparent; border: 1px dashed rgba(24, 32, 28, 0.08); color: rgba(24, 32, 28, 0.2); }
  .cell.today { outline: 2px solid var(--accent); outline-offset: 2px; }

  .outlets { display: grid; grid-template-columns: repeat(4, 1fr); gap: .5rem; }
  .outlet {
    display: flex; flex-direction: column; align-items: center; gap: .45rem;
    padding: .9rem .25rem; border-radius: 16px;
    border: 1px solid var(--line); background: var(--card);
    color: var(--ink); font-size: .72rem; font-weight: 500;
    transition: transform .15s, border-color .2s;
  }
  .outlet svg { color: var(--accent); }
  .outlet:active { transform: scale(.96); }
  .outlet:hover { border-color: rgba(24, 32, 28, 0.18); }
  .backup {
    width: 100%; margin-top: .6rem;
    display: flex; align-items: center; justify-content: center; gap: .45rem;
    padding: .8rem; border-radius: 14px; border: 1px dashed rgba(24, 32, 28, 0.12);
    background: none; color: var(--text-2); font-size: .8rem;
  }
  .track > .cta { margin-top: 2rem; }

  /* ── Sheets ── */
  .overlay {
    position: fixed; inset: 0; z-index: 200;
    display: flex; align-items: flex-end; justify-content: center;
    background: rgba(24, 32, 28, 0.193);
    -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);
    animation: fade .2s ease both;
  }
  .sheet {
    width: 100%; max-width: 520px; max-height: 92dvh; overflow-y: auto;
    padding: .75rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom));
    background: var(--paper-raised); border: 1px solid var(--line); border-bottom: none;
    border-radius: 26px 26px 0 0;
    animation: slideUp .32s cubic-bezier(.2,.9,.3,1) both;
  }
  .grab { width: 40px; height: 4px; border-radius: 4px; background: rgba(24, 32, 28, 0.15); margin: 0 auto 1rem; }
  .sheet-head { display: flex; align-items: center; gap: .75rem; margin-bottom: 1.1rem; }
  .sheet-head h3 { flex: 1; font-family: 'IBM Plex Sans', sans-serif; font-weight: 500; font-size: 1.25rem; }
  .sheet-title { font-family: 'IBM Plex Sans', sans-serif; font-weight: 500; font-size: 1.25rem; margin-bottom: .4rem; }
  .sheet-sub { font-size: .84rem; line-height: 1.55; color: var(--text-2); margin-bottom: 1rem; }

  .presets { display: flex; flex-wrap: wrap; gap: .45rem; margin-bottom: .8rem; }
  .text-input {
    width: 100%; height: 50px; padding: 0 1rem; border-radius: 14px;
    border: 1px solid var(--line); background: rgba(24, 32, 28, 0.03);
    color: var(--ink); font-size: .95rem; outline: none;
  }
  .text-input:focus, .num-input:focus { border-color: color-mix(in srgb, var(--accent) 50%, transparent); }
  .chips.small { margin-top: .75rem; }
  .field-row {
    display: flex; align-items: center; justify-content: space-between; gap: 1rem;
    padding: .9rem 0; font-size: .9rem; border-bottom: 1px solid var(--line);
  }
  .num-input, .time-input {
    width: 7.5rem; height: 44px; padding: 0 .9rem; border-radius: 12px; text-align: right;
    border: 1px solid var(--line); background: rgba(24, 32, 28, 0.03);
    color: var(--ink); font-size: 1rem; font-weight: 600; outline: none; color-scheme: dark;
  }

  .preview {
    margin: 1.1rem 0 .25rem; padding: 1.1rem; border-radius: 18px; text-align: center;
    background: color-mix(in srgb, var(--c) 10%, transparent);
    border: 1px solid color-mix(in srgb, var(--c) 25%, transparent);
    display: flex; flex-direction: column; align-items: center;
  }
  .preview strong { font-size: 2.6rem; line-height: 1; font-weight: 600; color: var(--c); font-variant-numeric: tabular-nums; }
  .preview span { font-size: .85rem; color: var(--text-2); margin-top: .3rem; }
  .preview em { font-style: normal; font-size: .78rem; color: var(--text-3); margin-top: .5rem; }
  .heavy-note { margin-top: .7rem; font-size: .76rem; color: var(--accent); }
  .preview.heavy { border-color: rgba(46, 106, 85, 0.35); }

  .sheet-actions { display: flex; align-items: center; gap: .75rem; margin-top: 1.25rem; }
  .sheet-actions .cta { flex: 1; }

  .menu { display: flex; flex-direction: column; margin-top: .5rem; }
  .menu button {
    display: flex; align-items: center; gap: .75rem;
    padding: 1rem .25rem; border: none; border-bottom: 1px solid var(--line);
    background: none; color: var(--ink); font-size: .95rem; text-align: left;
  }
  .menu button:last-child { border-bottom: none; }

  .toast {
    position: fixed; left: 50%; bottom: 6.5rem; transform: translateX(-50%); z-index: 300;
    padding: .7rem 1.1rem; border-radius: 999px;
    background: var(--ink); color: var(--paper); font-size: .84rem; font-weight: 500;
    box-shadow: 0 10px 30px rgba(24, 32, 28, 0.14);
    animation: toastIn .3s cubic-bezier(.2,.9,.3,1.2) both;
    white-space: nowrap;
  }

  /* ── Bottom nav (matches other pages) ── */
  .bottom-nav {
    display: flex; position: fixed; bottom: .875rem; left: 50%; transform: translateX(-50%);
    background: rgba(251, 250, 246, 0.94);
    -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px);
    border: 1px solid rgba(24, 32, 28, 0.07); border-radius: 999px;
    padding: .5rem .75rem; gap: .25rem;
    box-shadow: 0 8px 40px rgba(24, 32, 28, 0.175), inset 0 0 0 1px rgba(24, 32, 28, 0.04);
    z-index: 100;
  }
  .bnav-item {
    display: flex; flex-direction: column; align-items: center;
    gap: .18rem; padding: .4rem .875rem; border-radius: 40px;
    font-family: 'IBM Plex Sans', system-ui, sans-serif; font-size: .62rem; font-weight: 500;
    color: rgba(24, 32, 28, 0.35); text-decoration: none;
    transition: color .2s, background .2s;
  }
  .bnav-item svg { width: 19px; height: 19px; transition: transform .2s; }
  .bnav-item:hover, .bnav-item.active { color: var(--accent); background: var(--accent-wash); }
  .bnav-item.active svg { transform: scale(1.1); }
  @media (max-width: 420px) { .bnav-item { padding: .4rem .5rem; } }

  /* ── Print ── */
  .print-sheet { display: none; }
  @media print {
    :global(body) { background: #fff !important; color: #111 !important; }
    .page { background: #fff; }
    .page > :not(.print-sheet) { display: none !important; }
    .print-sheet { display: block; color: #111; font-family: 'IBM Plex Sans', sans-serif; padding: 0; }
    .print-sheet h1 { font-family: 'IBM Plex Sans', sans-serif; font-weight: 500; font-size: 22pt; }
    .print-sheet > p { font-size: 10pt; color: #555; margin: 2pt 0 12pt; }
    .print-sheet table { width: 100%; border-collapse: collapse; font-size: 9pt; }
    .print-sheet th { text-align: left; padding: 5pt 6pt; border-bottom: 1.5pt solid #111; font-weight: 600; }
    .print-sheet td { padding: 4pt 6pt; border-bottom: .5pt solid #ccc; vertical-align: middle; }
    .print-sheet td small { color: #777; margin-left: 4pt; }
    .print-sheet .box { display: inline-block; width: 9pt; height: 9pt; border: 1pt solid #333; border-radius: 2pt; margin-right: 6pt; vertical-align: -1pt; }
    .print-sheet tr { break-inside: avoid; }
    .print-foot { margin-top: 14pt; text-align: center; font-family: 'IBM Plex Sans Arabic', sans-serif; font-size: 12pt; color: #555; }
  }

  @keyframes rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes slideUp { from { transform: translateY(100%); } to { transform: none; } }
  @keyframes popIn { 0% { transform: scale(.8); } 60% { transform: scale(1.08); } 100% { transform: scale(1); } }
  @keyframes toastIn { from { opacity: 0; transform: translate(-50%, 10px); } to { opacity: 1; transform: translate(-50%, 0); } }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
</style>
