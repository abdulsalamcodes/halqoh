<script>
  import { onMount, tick } from 'svelte'
  import { INTRO_QUOTES, getAdhkaar } from '../adhkaar-data.js'

  const PREFS_KEY = 'halqah_adhkaar_prefs'
  const PROGRESS_PREFIX = 'halqah_adhkaar_'

  // Morning from 3am until 3pm, evening otherwise.
  function defaultSession() {
    const h = new Date().getHours()
    return h >= 3 && h < 15 ? 'morning' : 'evening'
  }

  function todayKey() {
    const d = new Date()
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
  }

  function loadJSON(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
  }

  // ── State ──────────────────────────────────────────────────
  let session   = $state(defaultSession())
  let counts    = $state({})
  let prefs     = $state({ fontSize: 26, translit: true, meaning: false })
  let showPrefs = $state(false)
  let quoteIdx  = $state(0)
  let bumpId    = $state(null)

  const list      = $derived(getAdhkaar(session))
  const doneCount = $derived(list.filter(it => (counts[it.id] || 0) >= it.count).length)
  const progress  = $derived(list.length ? doneCount / list.length : 0)
  const allDone   = $derived(list.length > 0 && doneCount === list.length)
  const nextId    = $derived(list.find(it => (counts[it.id] || 0) < it.count)?.id)

  const progressKey = $derived(`${PROGRESS_PREFIX}${session}_${todayKey()}`)

  // ── Persistence ────────────────────────────────────────────
  function loadProgress() {
    counts = loadJSON(progressKey, {})
  }

  function saveProgress() {
    try { localStorage.setItem(progressKey, JSON.stringify(counts)) } catch {}
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch {}
  }

  // Drop progress from earlier days so storage doesn't grow.
  function pruneOld() {
    try {
      const today = todayKey()
      Object.keys(localStorage)
        .filter(k => k.startsWith(PROGRESS_PREFIX) && !k.endsWith('_' + today))
        .forEach(k => localStorage.removeItem(k))
    } catch {}
  }

  // ── Actions ────────────────────────────────────────────────
  function switchSession(s) {
    if (s === session) return
    session = s
    editId = null
    loadProgress()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function vibrate(p) {
    try { navigator.vibrate?.(p) } catch {}
  }

  // Glide to the next unfinished dhikr.
  function advance() {
    setTimeout(() => {
      const target = list.find(it => (counts[it.id] || 0) < it.count)
      const el = target
        ? document.getElementById('dk-' + target.id)
        : document.getElementById('dk-complete')
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 450)
  }

  async function bump(item) {
    bumpId = null
    await tick()
    bumpId = item.id
  }

  // Set an item's count directly (clamped to 0…target). Returns true when
  // this change completed the dhikr.
  function setCount(item, n) {
    const prev = counts[item.id] || 0
    const next = Math.max(0, Math.min(item.count, Math.floor(Number(n) || 0)))
    if (next === prev) return false
    if (next === 0) {
      const { [item.id]: _, ...rest } = counts
      counts = rest
    } else {
      counts = { ...counts, [item.id]: next }
    }
    saveProgress()
    if (next >= item.count && prev < item.count) {
      vibrate([18, 40, 18])
      advance()
      return true
    }
    return false
  }

  function countUp(item) {
    const cur = counts[item.id] || 0
    if (cur >= item.count) return
    bump(item)
    if (!setCount(item, cur + 1)) vibrate(8)
  }

  // ── Hold to count fast ─────────────────────────────────────
  // Press and hold the counter: after a short pause it keeps counting,
  // speeding up the longer you hold, and stops at the target. A quick tap
  // still counts once, and moving the finger (scrolling) cancels the hold.
  const HOLD_DELAY = 420
  const MOVE_SLOP  = 10
  let hold = null
  let swallowClick = false

  function holdStart(e, item) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    holdEnd()
    swallowClick = false
    hold = { item, id: e.pointerId, x: e.clientX, y: e.clientY, steps: 0, fired: false }
    hold.timer = setTimeout(holdTick, HOLD_DELAY)
  }

  function holdTick() {
    if (!hold) return
    const { item } = hold
    const cur = counts[item.id] || 0
    if (cur >= item.count) return holdEnd()
    hold.fired = true
    hold.steps++
    if (!setCount(item, cur + 1) && hold.steps % 10 === 0) vibrate(6)
    if ((counts[item.id] || 0) >= item.count) return holdEnd()
    // Starts at about 6 a second and settles near 30 a second.
    hold.timer = setTimeout(holdTick, Math.max(32, 170 - hold.steps * 9))
  }

  function holdMove(e) {
    if (!hold || e.pointerId !== hold.id) return
    if (Math.abs(e.clientX - hold.x) > MOVE_SLOP || Math.abs(e.clientY - hold.y) > MOVE_SLOP) holdEnd()
  }

  function holdEnd() {
    if (!hold) return
    clearTimeout(hold.timer)
    if (hold.fired) {
      // The release after a hold shouldn't also count as a tap.
      swallowClick = true
      setTimeout(() => { swallowClick = false }, 400)
    }
    hold = null
  }

  function onCounterClick(item) {
    if (swallowClick) { swallowClick = false; return }
    countUp(item)
  }

  // ── Set the count / mark done ─────────────────────────────
  let editId    = $state(null)
  let editValue = $state('')

  function openEditor(item) {
    if (editId === item.id) return closeEditor()
    editId = item.id
    editValue = String(counts[item.id] || 0)
  }

  function closeEditor() {
    editId = null
  }

  function applyEdit(e, item) {
    e.preventDefault()
    const n = parseInt(editValue, 10)
    closeEditor()
    if (Number.isNaN(n)) return
    if (setCount(item, n)) return
    bump(item)
    tick().then(() => document.querySelector(`#dk-${item.id} .counter`)?.focus({ preventScroll: true }))
  }

  function markDone(item) {
    closeEditor()
    bump(item)
    setCount(item, item.count)
  }

  function focusSelect(node) {
    node.focus({ preventScroll: true })
    node.select()
  }

  function resetItem(item) {
    const { [item.id]: _, ...rest } = counts
    counts = rest
    saveProgress()
  }

  function resetAll() {
    counts = {}
    saveProgress()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function setFont(delta) {
    prefs.fontSize = Math.min(40, Math.max(18, prefs.fontSize + delta))
    savePrefs()
  }

  function togglePref(k) {
    prefs[k] = !prefs[k]
    savePrefs()
  }

  function jumpToNext() {
    const id = nextId
    if (id) document.getElementById('dk-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  function onKey(e) {
    if (showPrefs) { if (e.key === 'Escape') showPrefs = false; return }
    if (editId) { if (e.key === 'Escape') closeEditor(); return }
    // Space / Enter counts the current dhikr on desktop.
    if ((e.key === ' ' || e.key === 'Enter') && e.target === document.body) {
      const item = list.find(it => it.id === nextId)
      if (item) { e.preventDefault(); countUp(item) }
    }
  }

  // ── Ring geometry ──────────────────────────────────────────
  const R = 26
  const C = 2 * Math.PI * R

  onMount(() => {
    prefs = { ...prefs, ...loadJSON(PREFS_KEY, {}) }
    pruneOld()
    loadProgress()
    const t = setInterval(() => { quoteIdx = (quoteIdx + 1) % INTRO_QUOTES.length }, 9000)
    return () => { clearInterval(t); holdEnd() }
  })
</script>

<svelte:window onkeydown={onKey} />

<div class="page" class:evening={session === 'evening'}>
  <div class="sky" aria-hidden="true">
    <div class="orb"></div>
    <div class="stars"></div>
  </div>

  <!-- ── TOP BAR ───────────────────────────────────────────── -->
  <header class="topbar">
    <div class="seg" role="tablist" aria-label="Choose adhkaar">
      <span class="seg-thumb" style="transform:translateX({session === 'evening' ? '100%' : '0'})"></span>
      <button role="tab" aria-selected={session === 'morning'} class:on={session === 'morning'} onclick={() => switchSession('morning')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>
        </svg>
        Morning
      </button>
      <button role="tab" aria-selected={session === 'evening'} class:on={session === 'evening'} onclick={() => switchSession('evening')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
        </svg>
        Evening
      </button>
    </div>
    <button class="icon-btn" onclick={() => showPrefs = true} aria-label="Reading settings">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M4 7V4h16v3M9 20h6M12 4v16"/>
      </svg>
    </button>
    <div class="topbar-progress" aria-hidden="true"><span style="width:{progress * 100}%"></span></div>
  </header>

  <main class="main">
    <!-- ── HERO ─────────────────────────────────────────────── -->
    <section class="hero">
      <div class="hero-text">
        <p class="hero-ar" lang="ar" dir="rtl">{session === 'morning' ? 'أذكار الصباح' : 'أذكار المساء'}</p>
        <h1>{session === 'morning' ? 'Morning Adhkaar' : 'Evening Adhkaar'}</h1>
        <p class="hero-sub">
          {session === 'morning' ? 'After Fajr, until the sun is high' : 'After Asr, until night falls'}
          · {list.length} adhkaar
        </p>
        {#if !allDone && nextId}
          <button class="resume-btn" onclick={jumpToNext}>
            {doneCount === 0 ? 'Begin' : 'Continue'}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>
          </button>
        {/if}
      </div>
      <div class="ring" role="img" aria-label="{doneCount} of {list.length} completed">
        <svg viewBox="0 0 64 64">
          <circle cx="32" cy="32" r={R} class="ring-bg"/>
          <circle cx="32" cy="32" r={R} class="ring-fg"
            stroke-dasharray={C} stroke-dashoffset={C * (1 - progress)}/>
        </svg>
        <div class="ring-label">
          {#if allDone}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5L20 7"/></svg>
          {:else}
            <span class="ring-num"><strong>{doneCount}</strong>/{list.length}</span>
          {/if}
        </div>
      </div>
    </section>

    <!-- ── QUOTE ────────────────────────────────────────────── -->
    <section class="quote" aria-live="polite">
      {#key quoteIdx}
        <blockquote class="quote-body">
          <p>“{INTRO_QUOTES[quoteIdx].text}”</p>
          <cite>— {INTRO_QUOTES[quoteIdx].by}</cite>
        </blockquote>
      {/key}
      <div class="quote-dots">
        {#each INTRO_QUOTES as _, i}
          <button class:on={i === quoteIdx} onclick={() => quoteIdx = i} aria-label="Show quote {i + 1}"></button>
        {/each}
      </div>
    </section>

    <!-- ── LIST ─────────────────────────────────────────────── -->
    <ol class="list">
      {#each list as item, i (item.id)}
        {@const c = counts[item.id] || 0}
        {@const done = c >= item.count}
        <li id="dk-{item.id}" class="card" class:done class:current={item.id === nextId}>
          <div class="card-head">
            <span class="num">{i + 1}</span>
            {#if item.title}<span class="title">{item.title}</span>{/if}
            <span class="spacer"></span>
            {#if item.count === 1}
              <span class="times">Once</span>
            {:else}
              <button
                class="times times-btn"
                class:big={item.count >= 10}
                class:open={editId === item.id}
                onclick={() => openEditor(item)}
                aria-expanded={editId === item.id}
                aria-label="Recite {item.count} times. Set your count or mark as done"
              >
                ×{item.count}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z"/></svg>
              </button>
            {/if}
          </div>

          <p class="arabic" lang="ar" dir="rtl" style="font-size:{prefs.fontSize}px">{item.arabic}</p>

          {#if prefs.translit}
            <p class="translit">{item.translit}</p>
          {/if}
          {#if prefs.meaning}
            <p class="meaning">{item.meaning}</p>
          {/if}
          {#if item.countNote}
            <p class="count-note">{item.countNote}</p>
          {/if}

          {#if editId === item.id}
            <form class="setter" onsubmit={e => applyEdit(e, item)}>
              <label class="setter-field">
                <span class="setter-label">Counted</span>
                <input
                  type="number" inputmode="numeric" pattern="[0-9]*"
                  min="0" max={item.count}
                  bind:value={editValue}
                  use:focusSelect
                  aria-label="How many you've counted, out of {item.count}"
                />
                <span class="of">/ {item.count}</span>
              </label>
              <button type="submit" class="setter-save">Set</button>
              <div class="setter-links">
                {#if !done}
                  <button type="button" class="link" onclick={() => markDone(item)}>Mark all done</button>
                {/if}
                <button type="button" class="link" onclick={closeEditor}>Cancel</button>
              </div>
            </form>
          {:else}
          <div class="card-foot">
            <button
              class="counter"
              class:bump={bumpId === item.id}
              onclick={() => onCounterClick(item)}
              onpointerdown={e => !done && holdStart(e, item)}
              onpointermove={holdMove}
              onpointerup={holdEnd}
              onpointercancel={holdEnd}
              onpointerleave={holdEnd}
              oncontextmenu={e => e.preventDefault()}
              disabled={done}
              aria-label={done ? 'Completed' : item.count === 1 ? 'Mark as read' : `Count, ${c} of ${item.count}. Hold to count faster`}
            >
              <span class="counter-fill" style="width:{(c / item.count) * 100}%"></span>
              <span class="counter-text">
                {#if done}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5L20 7"/></svg>
                  Done
                {:else if item.count === 1}
                  Tap when read
                {:else}
                  <span class="tap-hint">Tap or hold</span>
                  <strong>{c}</strong><span class="of">/ {item.count}</span>
                {/if}
              </span>
            </button>
            {#if c > 0}
              <button class="reset-one" onclick={() => resetItem(item)} aria-label="Reset this dhikr">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
              </button>
            {/if}
          </div>
          {/if}
        </li>
      {/each}
    </ol>

    <!-- ── COMPLETE ─────────────────────────────────────────── -->
    <section id="dk-complete" class="complete" class:show={allDone}>
      {#if allDone}
        <div class="complete-glow" aria-hidden="true"></div>
        <p class="complete-ar" lang="ar" dir="rtl">الْحَمْدُ لِلَّهِ</p>
        <h2>You've completed the {session} adhkaar</h2>
        <p>May Allah accept it from you and keep you under His protection.</p>
        <div class="complete-actions">
          {#if session === 'morning'}
            <button class="ghost" onclick={() => switchSession('evening')}>View evening adhkaar</button>
          {:else}
            <button class="ghost" onclick={() => switchSession('morning')}>View morning adhkaar</button>
          {/if}
          <button class="link" onclick={resetAll}>Start again</button>
        </div>
      {:else}
        <p class="remaining">{list.length - doneCount} remaining · progress saves for today</p>
        {#if doneCount > 0}<button class="link" onclick={resetAll}>Reset all</button>{/if}
      {/if}
    </section>
  </main>

  <!-- ── SETTINGS SHEET ────────────────────────────────────── -->
  {#if showPrefs}
    <div class="overlay" onclick={() => showPrefs = false} role="presentation">
      <div class="sheet" onclick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Reading settings" tabindex="-1">
        <div class="grab"></div>
        <h3>Reading settings</h3>

        <div class="pref-row">
          <span>Arabic size</span>
          <div class="stepper">
            <button onclick={() => setFont(-2)} aria-label="Smaller text">A−</button>
            <output>{prefs.fontSize}</output>
            <button onclick={() => setFont(2)} aria-label="Larger text">A+</button>
          </div>
        </div>
        <p class="preview" lang="ar" dir="rtl" style="font-size:{prefs.fontSize}px">سُبْحَانَ اللَّهِ وَبِحَمْدِهِ</p>

        <label class="pref-row toggle">
          <span>Transliteration</span>
          <input type="checkbox" checked={prefs.translit} onchange={() => togglePref('translit')} />
          <span class="switch"></span>
        </label>
        <label class="pref-row toggle">
          <span>English meaning</span>
          <input type="checkbox" checked={prefs.meaning} onchange={() => togglePref('meaning')} />
          <span class="switch"></span>
        </label>

        <button class="done-btn" onclick={() => showPrefs = false}>Done</button>
      </div>
    </div>
  {/if}

  <!-- ── BOTTOM NAV ────────────────────────────────────────── -->
  <nav class="bottom-nav" aria-label="Main navigation">
    <a href="/" class="bnav-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
      </svg>
      <span>Discover</span>
    </a>
    <a href="/calendar.html" class="bnav-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
      </svg>
      <span>Calendar</span>
    </a>
    <a href="/adhkaar.html" class="bnav-item active" aria-current="page">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
      </svg>
      <span>Adhkaar</span>
    </a>
    <a href="/mysessions.html" class="bnav-item">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2v16z"/>
      </svg>
      <span>Saved</span>
    </a>
  </nav>
</div>

<style>
  .page {
    --accent: #E0B860;
    --accent-2: #C8922A;
    --accent-dim: rgba(224, 184, 96, 0.13);
    --sky-a: #3A2A14;
    --sky-b: #07101C;
    position: relative;
    min-height: 100dvh;
    background: var(--ink);
    transition: --accent .4s;
  }
  .page.evening {
    --accent: #9DB4FF;
    --accent-2: #6D83E0;
    --accent-dim: rgba(157, 180, 255, 0.13);
    --sky-a: #18204A;
    --sky-b: #07101C;
  }

  /* ── Ambient sky ── */
  .sky {
    position: fixed; inset: 0 0 auto 0; height: 70vh;
    background: linear-gradient(180deg, var(--sky-a) 0%, var(--sky-b) 100%);
    opacity: .55; pointer-events: none; z-index: 0;
    transition: background .6s;
  }
  .orb {
    position: absolute; top: -90px; right: -60px;
    width: 280px; height: 280px; border-radius: 50%;
    background: radial-gradient(circle, var(--accent) 0%, transparent 65%);
    opacity: .35; filter: blur(8px);
    transition: background .6s;
  }
  .stars {
    position: absolute; inset: 0; opacity: 0; transition: opacity .6s;
    background-image:
      radial-gradient(1px 1px at 12% 18%, #fff 50%, transparent),
      radial-gradient(1px 1px at 32% 8%, #fff 50%, transparent),
      radial-gradient(1.5px 1.5px at 58% 22%, #fff 50%, transparent),
      radial-gradient(1px 1px at 76% 12%, #fff 50%, transparent),
      radial-gradient(1px 1px at 88% 34%, #fff 50%, transparent),
      radial-gradient(1px 1px at 22% 40%, #fff 50%, transparent),
      radial-gradient(1.5px 1.5px at 46% 36%, #fff 50%, transparent);
  }
  .evening .stars { opacity: .6; }

  /* ── Top bar ── */
  .topbar {
    position: sticky; top: 0; z-index: 20;
    display: flex; align-items: center; gap: .75rem;
    padding: .75rem 1rem;
    background: rgba(7, 16, 28, .72);
    -webkit-backdrop-filter: blur(18px);
    backdrop-filter: blur(18px);
    border-bottom: 1px solid var(--border);
  }
  .seg {
    position: relative; flex: 1; max-width: 340px; margin: 0 auto;
    display: grid; grid-template-columns: 1fr 1fr;
    background: rgba(237,229,216,.05);
    border: 1px solid var(--border);
    border-radius: 999px; padding: 4px;
  }
  .seg-thumb {
    position: absolute; top: 4px; left: 4px; bottom: 4px;
    width: calc(50% - 4px); border-radius: 999px;
    background: var(--accent-dim);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 35%, transparent);
    transition: transform .35s cubic-bezier(.4,1.3,.5,1), background .4s;
  }
  .seg button {
    position: relative; z-index: 1;
    display: flex; align-items: center; justify-content: center; gap: .4rem;
    padding: .55rem .5rem; border: none; background: none;
    color: rgba(237,229,216,.45); font-size: .82rem; font-weight: 500;
    transition: color .25s;
  }
  .seg button svg { width: 16px; height: 16px; }
  .seg button.on { color: var(--accent); }

  .icon-btn {
    width: 40px; height: 40px; flex-shrink: 0;
    display: grid; place-items: center;
    border-radius: 50%; border: 1px solid var(--border);
    background: rgba(237,229,216,.04); color: var(--cream);
  }
  .icon-btn svg { width: 18px; height: 18px; }
  .icon-btn:hover { background: rgba(237,229,216,.09); }

  .topbar-progress {
    position: absolute; left: 0; right: 0; bottom: -1px; height: 2px;
  }
  .topbar-progress span {
    display: block; height: 100%;
    background: linear-gradient(90deg, var(--accent-2), var(--accent));
    box-shadow: 0 0 12px var(--accent);
    transition: width .5s cubic-bezier(.4,0,.2,1);
  }

  /* ── Main ── */
  .main {
    position: relative; z-index: 1;
    max-width: 680px; margin: 0 auto;
    padding: 1.5rem 1rem 8rem;
  }

  /* ── Hero ── */
  .hero {
    display: flex; align-items: center; gap: 1rem;
    padding: .5rem .25rem 1.25rem;
  }
  .hero-text { flex: 1; min-width: 0; }
  .hero-ar {
    font-family: 'Amiri', 'Scheherazade New', serif;
    font-size: 1.5rem; color: var(--accent);
    text-align: left; line-height: 1.4;
  }
  .hero h1 {
    font-family: 'Fraunces', Georgia, serif;
    font-weight: 500; font-size: clamp(1.7rem, 6vw, 2.3rem);
    letter-spacing: -.02em; line-height: 1.1;
  }
  .hero-sub { margin-top: .4rem; font-size: .8rem; color: rgba(237,229,216,.5); }
  .resume-btn {
    margin-top: 1rem;
    display: inline-flex; align-items: center; gap: .45rem;
    padding: .6rem 1.1rem; border-radius: 999px; border: none;
    background: var(--accent); color: #0B1422;
    font-weight: 600; font-size: .85rem;
    box-shadow: 0 6px 24px color-mix(in srgb, var(--accent) 35%, transparent);
    transition: transform .15s;
  }
  .resume-btn:active { transform: scale(.96); }
  .resume-btn svg { width: 15px; height: 15px; }

  .ring { position: relative; width: 92px; height: 92px; flex-shrink: 0; }
  .ring svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .ring-bg { fill: none; stroke: rgba(237,229,216,.08); stroke-width: 5; }
  .ring-fg {
    fill: none; stroke: var(--accent); stroke-width: 5; stroke-linecap: round;
    transition: stroke-dashoffset .6s cubic-bezier(.4,0,.2,1), stroke .4s;
    filter: drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 60%, transparent));
  }
  .ring-label {
    position: absolute; inset: 0; display: grid; place-items: center;
    font-size: .8rem; color: rgba(237,229,216,.5);
  }
  .ring-label strong { font-size: 1.45rem; color: var(--cream); font-weight: 600; }
  .ring-label svg { width: 30px; height: 30px; color: var(--accent); transform: none; }

  /* ── Quote ── */
  .quote {
    position: relative;
    padding: 1.1rem 1.2rem .9rem;
    border-radius: var(--radius);
    background: linear-gradient(135deg, rgba(237,229,216,.05), rgba(237,229,216,.015));
    border: 1px solid var(--border);
    margin-bottom: 1.5rem;
  }
  .quote::before {
    content: ''; position: absolute; left: 0; top: 14px; bottom: 14px; width: 3px;
    border-radius: 3px; background: var(--accent);
  }
  .quote-body { animation: fadeUp .5s ease both; min-height: 5.2rem; }
  .quote-body p {
    font-family: 'Fraunces', Georgia, serif; font-style: italic; font-weight: 300;
    font-size: .95rem; line-height: 1.6; color: rgba(237,229,216,.85);
  }
  .quote-body cite {
    display: block; margin-top: .5rem;
    font-style: normal; font-size: .72rem; letter-spacing: .04em;
    color: var(--accent);
  }
  .quote-dots { display: flex; gap: .35rem; margin-top: .6rem; }
  .quote-dots button {
    width: 6px; height: 6px; border-radius: 6px; border: none; padding: 0;
    background: rgba(237,229,216,.2); transition: width .3s, background .3s;
  }
  .quote-dots button.on { width: 18px; background: var(--accent); }

  /* ── Cards ── */
  .list { list-style: none; display: flex; flex-direction: column; gap: 1rem; }

  .card {
    position: relative;
    padding: 1.1rem 1.1rem 1rem;
    border-radius: 18px;
    background: var(--ink-1);
    border: 1px solid var(--border);
    scroll-margin: 90px;
    transition: border-color .3s, box-shadow .3s, opacity .4s, transform .3s;
  }
  .card.current {
    border-color: color-mix(in srgb, var(--accent) 40%, transparent);
    box-shadow: 0 0 0 4px var(--accent-dim), 0 12px 40px rgba(0,0,0,.35);
  }
  .card.done { opacity: .55; }
  .card.done .arabic { color: rgba(237,229,216,.75); }

  .card-head { display: flex; align-items: center; gap: .55rem; margin-bottom: .9rem; }
  .num {
    width: 26px; height: 26px; border-radius: 8px;
    display: grid; place-items: center;
    font-size: .72rem; font-weight: 600;
    background: rgba(237,229,216,.06); color: rgba(237,229,216,.55);
  }
  .card.current .num { background: var(--accent-dim); color: var(--accent); }
  .card.done .num { background: var(--accent); color: #0B1422; }
  .title { font-size: .8rem; font-weight: 500; color: rgba(237,229,216,.7); }
  .spacer { flex: 1; }
  .times {
    font-size: .72rem; font-weight: 600; letter-spacing: .02em;
    padding: .25rem .6rem; border-radius: 999px;
    background: rgba(237,229,216,.06); color: rgba(237,229,216,.6);
  }
  .times.big { background: var(--accent-dim); color: var(--accent); }
  .times-btn {
    display: inline-flex; align-items: center; gap: .3rem;
    border: 1px solid transparent; font-family: inherit;
    -webkit-tap-highlight-color: transparent;
    transition: border-color .2s, background .2s;
  }
  .times-btn svg { width: 11px; height: 11px; opacity: .55; transition: opacity .2s; }
  .times-btn:hover svg, .times-btn.open svg { opacity: 1; }
  .times-btn.open { border-color: color-mix(in srgb, var(--accent) 45%, transparent); }
  .times-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

  .arabic {
    font-family: 'Amiri', 'Scheherazade New', 'Traditional Arabic', serif;
    line-height: 2.05; color: var(--cream);
    text-align: right; white-space: pre-line;
    word-spacing: .05em;
  }
  .translit {
    margin-top: .9rem; padding-top: .9rem;
    border-top: 1px dashed rgba(237,229,216,.08);
    font-size: .86rem; line-height: 1.7; font-style: italic;
    color: rgba(237,229,216,.6); white-space: pre-line;
  }
  .meaning {
    margin-top: .75rem;
    font-size: .86rem; line-height: 1.7;
    color: rgba(237,229,216,.78);
  }
  .count-note { margin-top: .6rem; font-size: .74rem; color: var(--accent); }

  .card-foot { display: flex; gap: .5rem; margin-top: 1.1rem; }
  .counter {
    position: relative; overflow: hidden; flex: 1;
    min-height: 56px; border-radius: 14px;
    border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
    background: rgba(237,229,216,.03);
    color: var(--cream);
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation; user-select: none;
    -webkit-user-select: none; -webkit-touch-callout: none;
    transition: transform .1s, border-color .3s;
  }
  .counter:not(:disabled):active { transform: scale(.98); }
  .counter-fill {
    position: absolute; inset: 0 auto 0 0;
    background: linear-gradient(90deg, var(--accent-dim), color-mix(in srgb, var(--accent) 28%, transparent));
    transition: width .35s cubic-bezier(.4,0,.2,1);
  }
  .counter-text {
    position: relative;
    display: flex; align-items: baseline; justify-content: center; gap: .35rem;
    font-size: .9rem; font-weight: 500;
  }
  .counter-text svg { width: 16px; height: 16px; align-self: center; }
  .counter-text strong { font-size: 1.35rem; font-weight: 600; color: var(--accent); font-variant-numeric: tabular-nums; }
  .counter-text .of { color: rgba(237,229,216,.45); font-size: .85rem; }
  .tap-hint { color: rgba(237,229,216,.5); font-size: .78rem; margin-right: .35rem; }
  .counter.bump strong { animation: pop .3s ease; display: inline-block; }
  .counter:disabled {
    cursor: default; border-color: transparent;
    background: var(--accent-dim); color: var(--accent);
  }
  .counter:disabled .counter-fill { display: none; }
  .counter:disabled .counter-text { align-items: center; font-weight: 600; }

  .reset-one {
    width: 56px; flex-shrink: 0; border-radius: 14px;
    border: 1px solid var(--border); background: rgba(237,229,216,.03);
    color: rgba(237,229,216,.45); display: grid; place-items: center;
  }
  .reset-one svg { width: 18px; height: 18px; }
  .reset-one:hover { color: var(--cream); }

  /* ── Set the count ── */
  .setter {
    display: flex; flex-wrap: wrap; gap: .5rem; margin-top: 1.1rem;
    animation: fadeUp .25s ease both;
  }
  .setter-field {
    flex: 1; min-width: 0; min-height: 56px;
    display: flex; align-items: center; gap: .5rem;
    padding: 0 1rem; border-radius: 14px;
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    background: rgba(237,229,216,.03);
  }
  .setter-label { font-size: .78rem; color: rgba(237,229,216,.5); }
  .setter-field input {
    flex: 1; min-width: 0; width: 100%;
    border: none; background: none; outline: none;
    color: var(--accent); text-align: right;
    font-size: 1.35rem; font-weight: 600; font-variant-numeric: tabular-nums;
    -moz-appearance: textfield; appearance: textfield;
  }
  .setter-field input::-webkit-outer-spin-button,
  .setter-field input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
  .setter-field .of { color: rgba(237,229,216,.45); font-size: .85rem; }
  .setter-save {
    min-width: 72px; border-radius: 14px; border: none;
    background: var(--accent); color: #0B1422;
    font-weight: 600; font-size: .9rem;
  }
  .setter-save:active { transform: scale(.97); }
  .setter-links {
    flex-basis: 100%;
    display: flex; justify-content: center; gap: 1.5rem;
    padding-top: .15rem;
  }
  .setter-links .link { padding: .35rem .25rem; }

  /* ── Completion ── */
  .complete { margin-top: 2rem; text-align: center; scroll-margin: 120px; }
  .complete.show {
    position: relative; overflow: hidden;
    padding: 2.25rem 1.25rem;
    border-radius: 22px;
    background: linear-gradient(160deg, var(--accent-dim), rgba(237,229,216,.02));
    border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
    animation: fadeUp .6s ease both;
  }
  .complete-glow {
    position: absolute; left: 50%; top: -60px; width: 220px; height: 220px;
    transform: translateX(-50%); border-radius: 50%;
    background: radial-gradient(circle, var(--accent), transparent 65%); opacity: .3;
    animation: breathe 3s ease-in-out infinite;
  }
  .complete-ar {
    position: relative;
    font-family: 'Amiri', serif; font-size: 2.4rem; color: var(--accent);
  }
  .complete h2 {
    position: relative;
    font-family: 'Fraunces', Georgia, serif; font-weight: 500;
    font-size: 1.3rem; margin-top: .25rem;
  }
  .complete p { position: relative; font-size: .85rem; color: rgba(237,229,216,.6); margin-top: .5rem; }
  .complete-actions {
    position: relative;
    display: flex; flex-direction: column; align-items: center; gap: .6rem; margin-top: 1.4rem;
  }
  .ghost {
    padding: .7rem 1.3rem; border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
    background: none; color: var(--accent); font-weight: 500; font-size: .85rem;
  }
  .link {
    border: none; background: none; color: rgba(237,229,216,.5);
    font-size: .8rem; text-decoration: underline; text-underline-offset: 3px;
  }
  .remaining { font-size: .78rem; color: rgba(237,229,216,.4); margin-bottom: .5rem; }

  /* ── Settings sheet ── */
  .overlay {
    position: fixed; inset: 0; z-index: 200;
    background: rgba(0,0,0,.55);
    -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);
    display: flex; align-items: flex-end; justify-content: center;
    animation: fade .2s ease both;
  }
  .sheet {
    width: 100%; max-width: 480px;
    background: var(--ink-1);
    border: 1px solid var(--border); border-bottom: none;
    border-radius: 24px 24px 0 0;
    padding: .75rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom));
    animation: slideUp .3s cubic-bezier(.2,.9,.3,1) both;
  }
  .grab { width: 40px; height: 4px; border-radius: 4px; background: rgba(237,229,216,.15); margin: 0 auto 1rem; }
  .sheet h3 { font-family: 'Fraunces', Georgia, serif; font-weight: 500; font-size: 1.15rem; margin-bottom: 1rem; }
  .pref-row {
    display: flex; align-items: center; justify-content: space-between;
    padding: .85rem 0; border-bottom: 1px solid var(--border);
    font-size: .9rem;
  }
  .stepper { display: flex; align-items: center; gap: .5rem; }
  .stepper button {
    width: 40px; height: 36px; border-radius: 10px;
    border: 1px solid var(--border); background: rgba(237,229,216,.04);
    color: var(--cream); font-weight: 600; font-size: .85rem;
  }
  .stepper output { min-width: 2ch; text-align: center; font-variant-numeric: tabular-nums; color: var(--accent); }
  .preview {
    font-family: 'Amiri', serif; text-align: center;
    padding: .75rem 0; color: var(--cream); line-height: 1.8;
    border-bottom: 1px solid var(--border);
  }
  .toggle { cursor: pointer; position: relative; }
  .toggle input { position: absolute; opacity: 0; pointer-events: none; }
  .switch {
    width: 44px; height: 26px; border-radius: 26px;
    background: rgba(237,229,216,.12); position: relative; transition: background .2s;
  }
  .switch::after {
    content: ''; position: absolute; top: 3px; left: 3px;
    width: 20px; height: 20px; border-radius: 50%;
    background: var(--cream); transition: transform .25s cubic-bezier(.4,1.3,.5,1);
  }
  .toggle input:checked + .switch { background: var(--accent); }
  .toggle input:checked + .switch::after { transform: translateX(18px); }
  .toggle input:focus-visible + .switch { outline: 2px solid var(--accent); outline-offset: 2px; }
  .done-btn {
    width: 100%; margin-top: 1.25rem; padding: .85rem;
    border-radius: 14px; border: none;
    background: var(--accent); color: #0B1422; font-weight: 600;
  }

  /* ── Bottom nav (matches other pages) ── */
  .bottom-nav {
    display: flex;
    position: fixed;
    bottom: .875rem;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(10,18,32,.94);
    -webkit-backdrop-filter: blur(20px);
    backdrop-filter: blur(20px);
    border: 1px solid rgba(237,229,216,.07);
    border-radius: 999px;
    padding: .5rem .75rem;
    gap: .25rem;
    box-shadow: 0 8px 40px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,255,255,.04);
    z-index: 100;
  }
  .bnav-item {
    display: flex; flex-direction: column; align-items: center;
    gap: .18rem; padding: .4rem .875rem; border-radius: 40px;
    font-family: 'Sora', system-ui, sans-serif;
    font-size: .62rem; font-weight: 500;
    color: rgba(237,229,216,.35);
    text-decoration: none; border: none; background: none;
    cursor: pointer; transition: color .2s, background .2s;
  }
  .bnav-item svg { width: 19px; height: 19px; transition: transform .2s; }
  .bnav-item:hover,
  .bnav-item.active { color: var(--gold); background: var(--gold-dim); }
  .bnav-item.active svg { transform: scale(1.1); }

  @keyframes fadeUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
  @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes slideUp { from { transform: translateY(100%); } to { transform: none; } }
  @keyframes pop { 0% { transform: scale(1); } 40% { transform: scale(1.35); } 100% { transform: scale(1); } }
  @keyframes breathe { 0%,100% { opacity: .22; } 50% { opacity: .4; } }

  @media (max-width: 420px) {
    .bnav-item { padding: .4rem .55rem; }
  }
  @media (max-width: 380px) {
    .ring { width: 78px; height: 78px; }
  }
  @media (max-width: 350px) {
    .setter-label { display: none; }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation: none !important; transition: none !important; }
  }
</style>
