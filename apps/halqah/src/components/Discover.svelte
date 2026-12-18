<script>
  import AppMark from '@maqsid/shared/AppMark.svelte'
  import BottomNav from './BottomNav.svelte'
  import { onMount } from 'svelte'
  import { showNotification } from '../pwa'
  import { sessions as allSessions, regularSessions, isRamadan, isRamadanOnly } from '../lib/sessions.js'
  import { fold, plainName, initials, parseSharePath, teacherSlug, sessionSlug, teacherPath, sessionPath } from '../lib/links.js'
  import ShareBar from './ShareBar.svelte'
  import SearchSelect from './SearchSelect.svelte'

  let { onNavigate = null } = $props()

  const halqahs = allSessions
  let searchQuery = $state('')
  let selectedCategory = $state('All Categories')
  let selectedDay = $state('All Days')
  let selectedLanguage = $state('All Languages')
  let selectedSpeaker = $state('')
  let selectedSession = $state(null)
  let view = $state('sessions')          // 'sessions' | 'teachers'
  let selectedTeacher = $state(null)     // a lecturer name, in the teachers view
  let showAbout = $state(false)
  let filtersOpen = $state(false)
  let notificationsEnabled = $state(false)
  let savedSessions = $state([])
  let sessionReminders = $state({})

  const categories = ['All Categories', 'Quran Studies', 'Hadith Explanations', 'Islamic Law', 'Spirituality', 'Language']
  const dayOptions  = ['All Days', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const languages   = ['All Languages', 'yoruba', 'english', 'arabic', 'hausa', 'french']
  const days        = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  import { safeLink } from '../lib/safe-url.js'

  function loadSavedSessions() {
    try {
      const saved = localStorage.getItem('savedSessions')
      savedSessions = saved ? JSON.parse(saved) : []
    } catch { savedSessions = [] }
  }

  function toggleSave(halqah, e) {
    if (e) e.stopPropagation()
    const already = savedSessions.includes(halqah.id)
    savedSessions = already
      ? savedSessions.filter(id => id !== halqah.id)
      : [...savedSessions, halqah.id]
    localStorage.setItem('savedSessions', JSON.stringify(savedSessions))
    window.dispatchEvent(new Event('halqah:saved'))
  }

  function isSaved(id) { return savedSessions.includes(id) }

  function getCategoryName(cat) {
    if (!cat) return 'General'
    try { return JSON.parse(cat).name || 'General' } catch { return 'General' }
  }

  // dayOptions starts with 'All Days', so Sunday is at 1 while the data says 0.
  function getDayIndex(day) { return dayOptions.indexOf(day) - 1 }

  let filteredHalqahs = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase()
    return halqahs.filter(h => {
      const matchesSearch = !q ||
        h.title?.toLowerCase().includes(q) ||
        h.lecturer?.toLowerCase().includes(q)
      const matchesCategory = selectedCategory === 'All Categories' || getCategoryName(h.category) === selectedCategory
      const matchesDay = selectedDay === 'All Days' || (h.schedule?.recurring?.days || []).includes(getDayIndex(selectedDay))
      const matchesLanguage = selectedLanguage === 'All Languages' || h.language?.toLowerCase() === selectedLanguage.toLowerCase()
      const matchesSpeaker = !selectedSpeaker || h.lecturer === selectedSpeaker
      return matchesSearch && matchesCategory && matchesDay && matchesLanguage && matchesSpeaker
    })
  })

  function getDays(sched) {
    if (!sched?.recurring?.days) return ''
    return sched.recurring.days.map(d => days[d]).join(' · ')
  }

  function getDaysFull(sched) {
    if (!sched?.recurring?.days) return ''
    return sched.recurring.days.map(d => dayOptions[d + 1]).join(', ')
  }

  function getTime(sched) {
    const start = sched?.recurring?.start_time
    const end   = sched?.recurring?.end_time
    if (!start && !end) return ''
    if (!start || !end) return start || end
    return start + ' – ' + end
  }

  async function requestNotificationPermission() {
    if (!('Notification' in window)) return false
    if (Notification.permission === 'granted') { notificationsEnabled = true; return true }
    if (Notification.permission === 'denied') return false
    const permission = await Notification.requestPermission()
    notificationsEnabled = permission === 'granted'
    return notificationsEnabled
  }

  function toggleReminder(halqah) {
    const current = sessionReminders[halqah.id] || false
    sessionReminders = { ...sessionReminders, [halqah.id]: !current }
    localStorage.setItem('sessionReminders', JSON.stringify(sessionReminders))
    if (!current && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      console.log('Reminder scheduled for:', halqah.title)
    }
  }

  function hasReminder(id) { return sessionReminders[id] || false }

  function checkReminders() {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const now = new Date()
    const currentDay = now.getDay()
    const currentTime = now.getHours() * 60 + now.getMinutes()
    halqahs.forEach(halqah => {
      if (!sessionReminders[halqah.id]) return
      if (!halqah.schedule?.recurring?.days || !halqah.schedule?.recurring?.start_time) return
      if (halqah.schedule.recurring.days.indexOf(currentDay) === -1) return
      const [h, m] = halqah.schedule.recurring.start_time.split(':').map(Number)
      const start = h * 60 + m
      if (currentTime >= start - 15 && currentTime < start - 14) {
        showNotification('Session Starting Soon', {
          body: `${halqah.title} starts in 15 minutes`,
          icon: '/icons/icon-192.png',
          tag: `reminder-${halqah.id}`,
        })
      }
    })
  }

  function catColor(cat) {
    const map = {
      'Quran Studies':       '#2E6A55',
      'Hadith Explanations': '#2E6A55',
      'Islamic Law':         '#2E6A55',
      'Spirituality':        '#2E6A55',
      'Language':            '#2E6A55',
    }
    return map[cat] || '#2E6A55'
  }

  // ── Teachers ──
  function dayList(set) {
    const sorted = [...set].sort((a, b) => a - b)
    if (sorted.length === 7) return 'Daily'
    return sorted.map(d => days[d]).join(', ')
  }

  // Every teacher with a regular class, Ramadan-only classes included, so
  // shared links always open. `active` is what is on Discover today.
  const ramadanNow = isRamadan()
  const shownIds = new Set(halqahs.map(h => h.id))
  const hiddenNow = (h) => !shownIds.has(h.id)

  const allTeachers = (() => {
    const map = new Map()
    for (const h of regularSessions) {
      if (!h.lecturer) continue
      const t = map.get(h.lecturer) ?? { name: h.lecturer, sessions: [], active: [], days: new Set(), langs: new Set() }
      t.sessions.push(h)
      if (!hiddenNow(h)) t.active.push(h)
      map.set(h.lecturer, t)
    }
    return [...map.values()]
      .map(t => {
        for (const h of t.active.length ? t.active : t.sessions) {
          for (const d of h.schedule?.recurring?.days || []) t.days.add(d)
          if (h.language) t.langs.add(h.language.toLowerCase())
        }
        return { ...t, short: plainName(t.name) }
      })
      .sort((a, b) => fold(a.short).localeCompare(fold(b.short)))
  })()

  // The Teachers tab lists those with classes on now.
  let teachers = $derived(allTeachers.filter(t => t.active.length))

  let shownTeachers = $derived.by(() => {
    const q = fold(searchQuery.trim())
    if (!q) return teachers
    return teachers.filter(t => fold(t.name).includes(q) || t.active.some(s => fold(s.title).includes(q)))
  })

  let teacher = $derived(allTeachers.find(t => t.name === selectedTeacher) ?? null)

  // A teacher's classes in week order: first day, then start time.
  const firstDay = (h) => Math.min(...(h.schedule?.recurring?.days?.length ? h.schedule.recurring.days : [9]))
  let teacherSessions = $derived(
    teacher
      ? [...teacher.sessions].sort((a, b) =>
          hiddenNow(a) - hiddenNow(b) || firstDay(a) - firstDay(b) ||
          String(a.schedule?.recurring?.start_time).localeCompare(String(b.schedule?.recurring?.start_time)))
      : []
  )

  // Teachers and sessions have their own addresses, so the phone's back
  // button works and every link can be shared:
  //   /teachers/<name>   /sessions/<title>   /?view=teachers
  function readUrl() {
    const share = parseSharePath(location.pathname)
    const q = new URLSearchParams(location.search)
    selectedSession = null
    selectedTeacher = null
    view = 'sessions'
    if (share?.kind === 'teacher') {
      selectedTeacher = allTeachers.find(t => teacherSlug(t.name) === share.slug)?.name ?? null
      view = 'teachers'
    } else if (share?.kind === 'session') {
      selectedSession = regularSessions.find(h => sessionSlug(h) === share.slug) ?? null
    } else if (q.get('teacher')) {                 // older ?teacher=Name links
      selectedTeacher = q.get('teacher')
      view = 'teachers'
    } else if (q.get('view') === 'teachers') {
      view = 'teachers'
    }
  }

  const here = () => (selectedTeacher ? teacherPath(selectedTeacher) : view === 'teachers' ? '/?view=teachers' : '/')

  function setView(v) {
    if (v === view && !selectedTeacher) return
    view = v
    selectedTeacher = null
    history.replaceState(null, '', here())
  }

  function openTeacher(name) {
    selectedSession = null
    view = 'teachers'
    selectedTeacher = name
    history.pushState({ teacher: name }, '', teacherPath(name))
    window.scrollTo({ top: 0 })
  }

  function closeTeacher() {
    if (history.state?.teacher) history.back()
    else { selectedTeacher = null; history.replaceState(null, '', here()) }
  }

  function openSession(h) {
    selectedSession = h
    history.pushState({ session: h.id }, '', sessionPath(h))
  }

  function closeSession() {
    if (history.state?.session) history.back()
    else { selectedSession = null; history.replaceState(null, '', here()) }
  }

  // ── Filter options ──
  const opt = (v, l = v) => ({ value: v, label: l })
  let speakerOptions = $derived([
    opt('', 'All'),
    ...teachers.map(t => ({ value: t.name, label: t.name, hint: String(t.active.length) })),
  ])

  function clearFilters() {
    selectedCategory = 'All Categories'
    selectedDay = 'All Days'
    selectedLanguage = 'All Languages'
    selectedSpeaker = ''
  }

  let hasActiveFilters = $derived.by(() =>
    selectedCategory !== 'All Categories' ||
    selectedDay !== 'All Days' ||
    selectedLanguage !== 'All Languages' ||
    selectedSpeaker !== ''
  )

  onMount(() => {
    loadSavedSessions()
    readUrl()
    window.addEventListener('popstate', readUrl)

    try {
      const saved = localStorage.getItem('sessionReminders')
      sessionReminders = saved ? JSON.parse(saved) : {}
    } catch {}

    if ('Notification' in window) {
      notificationsEnabled = Notification.permission === 'granted'
    }

    checkReminders()
    const interval = setInterval(checkReminders, 60000)
    return () => {
      clearInterval(interval)
      window.removeEventListener('popstate', readUrl)
    }
  })
</script>

<!-- ─── SHELL ─────────────────────────────────────────────── -->
<div class="app">

  <!-- Ambient background orbs -->
  <div class="bg-orbs" aria-hidden="true">
    <div class="orb orb-gold"></div>
    <div class="orb orb-sage"></div>
  </div>

  <!-- ── NAV ── -->
  <nav class="navbar">
    <div class="brand">
      <AppMark id="halqah" size={30} class="logo" />
      <span class="brand-name">Halqah</span>
    </div>
    <div class="nav-right">
      <button class="icon-btn" onclick={() => showAbout = true} aria-label="About">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
          <path d="M12 16v-4M12 8h.01"/>
        </svg>
      </button>
      <a href="/mysessions.html" class="icon-btn" aria-label="My saved sessions">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2v16z"/>
        </svg>
        {#if savedSessions.length > 0}
          <span class="nav-badge">{savedSessions.length}</span>
        {/if}
      </a>
    </div>
  </nav>

  <!-- ── HERO ── -->
  <header class="hero">
    <p class="hero-eyebrow">السلام عليكم</p>
    <h1 class="hero-title">Discover sessions</h1>
    <p class="hero-sub">Islamic knowledge circles, found for you</p>
  </header>

  <div class="view-tabs" role="tablist" aria-label="Browse by">
    <button role="tab" aria-selected={view === 'sessions'} onclick={() => setView('sessions')}>
      Sessions <span class="tab-count">{halqahs.length}</span>
    </button>
    <button role="tab" aria-selected={view === 'teachers'} onclick={() => setView('teachers')}>
      Teachers <span class="tab-count">{teachers.length}</span>
    </button>
  </div>

  {#if !(view === 'teachers' && teacher)}
  <div class="search-row">
    <div class="search-bar">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
      <input type="text" placeholder={view === 'teachers' ? 'Search teachers…' : 'Search sessions or teachers…'} bind:value={searchQuery} />
      {#if searchQuery}<button class="clear" onclick={() => searchQuery = ''}>×</button>{/if}
    </div>
    {#if view === 'sessions'}
    <button
      class="filter-toggle"
      class:open={filtersOpen}
      class:active={hasActiveFilters}
      onclick={() => filtersOpen = !filtersOpen}
      aria-label="Toggle filters"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 6h18M7 12h10M11 18h2"/>
      </svg>
      {#if hasActiveFilters}
        <span class="filter-dot"></span>
      {/if}
    </button>
    {/if}
  </div>
  {/if}

  {#if filtersOpen && view === 'sessions'}
    <div class="filters">
      <SearchSelect label="Category" bind:value={selectedCategory} options={categories.map(c => opt(c, c === 'All Categories' ? 'All' : c))} />
      <SearchSelect label="Day" bind:value={selectedDay} options={dayOptions.map(d => opt(d, d === 'All Days' ? 'Any' : d))} />
      <SearchSelect label="Language" bind:value={selectedLanguage} options={languages.map(l => opt(l, l === 'All Languages' ? 'All' : l[0].toUpperCase() + l.slice(1)))} />
      <SearchSelect label="Speaker" bind:value={selectedSpeaker} options={speakerOptions} searchable placeholder="Search speakers…" />
      {#if hasActiveFilters}<button class="clear-btn" onclick={clearFilters}>Clear</button>{/if}
    </div>
    {#if halqahs.length > 0}
      <div class="results-count">
        {hasActiveFilters ? `Showing ${filteredHalqahs.length} of ${halqahs.length}` : `${halqahs.length} sessions available`}
      </div>
    {/if}
  {/if}

  <!-- ── CONTENT ── -->
  <main class="content">
    {#if view === 'teachers' && teacher}
      <section class="teacher-page" aria-labelledby="teacher-name">
        <button class="back-link" onclick={closeTeacher}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
          All teachers
        </button>
        <div class="teacher-head">
          <span class="t-avatar lg" aria-hidden="true">{initials(teacher.name)}</span>
          <div class="t-body">
            <h2 id="teacher-name" class="teacher-name">{teacher.name}</h2>
            <p class="t-meta">
              {teacher.active.length || teacher.sessions.length} {(teacher.active.length || teacher.sessions.length) === 1 ? 'class' : 'classes'}
              · <span class="cap">{[...teacher.langs].join(', ')}</span>
              · {dayList(teacher.days)}
              {#if teacher.active.length && teacher.sessions.length > teacher.active.length}
                · {teacher.sessions.length - teacher.active.length} more in Ramadan
              {/if}
            </p>
          </div>
        </div>
        <div class="teacher-share">
          <ShareBar teacher={{ name: teacher.name, sessions: teacher.active.length ? teacherSessions.filter(h => !hiddenNow(h)) : teacherSessions }} />
        </div>
        <div class="cards">
          {#each teacherSessions as halqah, i (halqah.id)}
            {@render sessionCard(halqah, i, false)}
          {/each}
        </div>
      </section>

    {:else if view === 'teachers'}
      <p class="results-meta">
        {shownTeachers.length} {shownTeachers.length === 1 ? 'teacher' : 'teachers'}{searchQuery ? ` matching “${searchQuery}”` : ''}
      </p>
      {#if shownTeachers.length === 0}
        <div class="empty-state">
          <p class="empty-label">No teacher matches “{searchQuery}”</p>
          <button class="cta-btn" onclick={() => (searchQuery = '')}>Show all teachers</button>
        </div>
      {:else}
        <ul class="teacher-list">
          {#each shownTeachers as t, i (t.name)}
            <li style="--delay:{Math.min(i, 12) * 30}ms">
              <button class="teacher-row" onclick={() => openTeacher(t.name)}>
                <span class="t-avatar" aria-hidden="true">{initials(t.name)}</span>
                <span class="t-body">
                  <span class="t-name">{t.name}</span>
                  <span class="t-meta">
                    {t.active.length} {t.active.length === 1 ? 'class' : 'classes'}
                    · <span class="cap">{[...t.langs].join(', ')}</span>
                    · {dayList(t.days)}
                  </span>
                </span>
                <svg class="t-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
              </button>
            </li>
          {/each}
        </ul>
      {/if}

    {:else}
    {#if hasActiveFilters || searchQuery}

      <p class="results-meta">{filteredHalqahs.length} of {halqahs.length} sessions</p>
    {/if}

    {#if filteredHalqahs.length === 0}
      <div class="empty-state">
        <p class="empty-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 19a8 8 0 100-16 8 8 0 000 16z"/><path d="M21 21l-4.35-4.35"/></svg></p>
        <p class="empty-label">No sessions match your filters</p>
        {#if hasActiveFilters}
          <button class="cta-btn" onclick={clearFilters}>Clear filters</button>
        {/if}
      </div>

    {:else}
      <div class="cards">
        {#each filteredHalqahs as halqah, i (halqah.id)}
          {@render sessionCard(halqah, i, true)}
        {/each}
      </div>

    {/if}
    {/if}
  </main>

  {#snippet sessionCard(halqah, i, showLecturer)}
          {@const cat = getCategoryName(halqah.category)}
          {@const color = catColor(cat)}
          <div
            class="card"
            style="--cat:{color}; --delay:{Math.min(i, 10) * 45}ms"
            onclick={() => openSession(halqah)}
            role="button"
            tabindex="0"
            onkeydown={(e) => e.key === 'Enter' && openSession(halqah)}
          >
            <div class="card-top">
              <span class="cat-tag" style="--cat:{color}">{cat}</span>
              {#if hiddenNow(halqah)}<span class="season-tag">Ramadan only</span>{/if}
              <button
                class="save-btn"
                class:saved={isSaved(halqah.id)}
                onclick={(e) => toggleSave(halqah, e)}
                aria-label={isSaved(halqah.id) ? 'Unsave session' : 'Save session'}
              >
                <svg viewBox="0 0 24 24" fill={isSaved(halqah.id) ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2v16z"/>
                </svg>
              </button>
            </div>
            <h3 class="card-title">{halqah.title}</h3>
            {#if showLecturer && halqah.lecturer}
              <p class="card-lecturer">{halqah.lecturer}</p>
            {/if}
            <div class="card-meta">
              {#if getDays(halqah.schedule)}
                <span class="meta-chip">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
                  </svg>
                  {getDays(halqah.schedule)}
                </span>
              {/if}
              {#if getTime(halqah.schedule)}
                <span class="meta-chip">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>
                  </svg>
                  {getTime(halqah.schedule)}
                </span>
              {/if}
              {#if halqah.language}
                <span class="meta-chip lang">{halqah.language}</span>
              {/if}
            </div>
          </div>
  {/snippet}

  <BottomNav current="discover" />

  <!-- ── SESSION MODAL ── -->
  {#if selectedSession}
    {@const cat  = getCategoryName(selectedSession.category)}
    {@const color = catColor(cat)}
    <div class="overlay" onclick={closeSession} role="dialog" aria-modal="true" aria-label="Session details">
      <div class="sheet" onclick={(e) => e.stopPropagation()}>
        <div class="sheet-handle" aria-hidden="true"></div>
        <button class="sheet-close" onclick={closeSession} aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>

        <!-- Header -->
        <div class="sheet-header" style="--cat:{color}">
          <span class="cat-tag" style="--cat:{color}">{cat}</span>
          <h2 class="sheet-title">{selectedSession.title}</h2>
          {#if selectedSession.lecturer}
            <button class="sheet-lecturer" onclick={() => openTeacher(selectedSession.lecturer)}>
              {selectedSession.lecturer}
              <span class="sheet-lecturer-more">All their classes
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
              </span>
            </button>
          {/if}
        </div>

        <!-- Body -->
        <div class="sheet-body">
          {#if selectedSession.summary || selectedSession.about}
            <p class="sheet-summary">{selectedSession.summary || selectedSession.about}</p>
          {/if}

          <div class="detail-grid">
            <div class="detail-row">
              <span class="detail-label">Schedule</span>
              <span class="detail-val">{getDaysFull(selectedSession.schedule) || '—'}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Time</span>
              <span class="detail-val">{getTime(selectedSession.schedule) || '—'}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Mode</span>
              <span class="detail-val">{selectedSession.schedule?.mode || 'Online'}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Language</span>
              <span class="detail-val" style="text-transform:capitalize">{selectedSession.language || '—'}</span>
            </div>
            {#if selectedSession.subcategory}
              <div class="detail-row">
                <span class="detail-label">Topic</span>
                <span class="detail-val">{selectedSession.subcategory}</span>
              </div>
            {/if}
          </div>

          {#if selectedSession.schedule?.onlineLinks?.length}
            <div class="join-section">
              <p class="join-label">Join Links</p>
              <div class="join-links">
                {#each selectedSession.schedule.onlineLinks.filter(l => safeLink(l.link)) as link}
                  <a href={safeLink(link.link)} target="_blank" rel="noopener noreferrer" class="join-btn">
                    <span class="join-platform">{link.platform}</span>
                    <span>Join {link.platform} →</span>
                  </a>
                {/each}
              </div>
            </div>
          {/if}

          {#if hiddenNow(selectedSession) && isRamadanOnly(selectedSession) && !ramadanNow}
            <p class="season-note">This class runs in Ramadan. It shows on Discover when Ramadan starts.</p>
          {/if}

          <ShareBar session={selectedSession} />

          <div class="sheet-actions">
            <button
              class="action-btn secondary"
              class:on={hasReminder(selectedSession.id)}
              onclick={() => requestNotificationPermission().then(() => toggleReminder(selectedSession))}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0"/>
              </svg>
              {hasReminder(selectedSession.id) ? 'Reminder On' : 'Remind Me'}
            </button>
            <button
              class="action-btn primary"
              class:saved={isSaved(selectedSession.id)}
              onclick={() => toggleSave(selectedSession)}
            >
              <svg viewBox="0 0 24 24" fill={isSaved(selectedSession.id) ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2">
                <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2v16z"/>
              </svg>
              {isSaved(selectedSession.id) ? 'Saved' : 'Save Session'}
            </button>
          </div>
        </div>
      </div>
    </div>
  {/if}

  <!-- ── ABOUT MODAL ── -->
  {#if showAbout}
    <div class="overlay" onclick={() => showAbout = false} role="dialog" aria-modal="true" aria-label="About Halqah">
      <div class="sheet" onclick={(e) => e.stopPropagation()}>
        <div class="sheet-handle" aria-hidden="true"></div>
        <button class="sheet-close" onclick={() => showAbout = false} aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M18 6L6 18M6 6l12 12"/>
          </svg>
        </button>

        <div class="about-header">
          <div class="about-logo-ring">
            <AppMark id="halqah" size={60} class="about-logo" />
          </div>
          <h2 class="about-title">Halqah Directories</h2>
          <p class="about-sub">Discover Islamic Knowledge Sessions</p>
        </div>

        <div class="sheet-body">
          <div class="about-card">
            <div class="about-card-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h6a4 4 0 014 4v12a3 3 0 00-3-3H2z"/><path d="M22 4h-6a4 4 0 00-4 4v12a3 3 0 013-3h7z"/></svg></div>
            <div>
              <h3>What is Halqah?</h3>
              <p>A curated directory of authentic Islamic knowledge sessions compiled for the Ummah. We make it easy to discover beneficial gatherings from trusted scholars.</p>
            </div>
          </div>
          <div class="about-card">
            <div class="about-card-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg></div>
            <div>
              <h3>Our Mission</h3>
              <p>We ask Allah to accept this effort as <strong>ibadah</strong>. This is a free service with no ads, no subscriptions — only sincerity.</p>
            </div>
          </div>
          <div class="about-card">
            <div class="about-card-icon"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z"/><path d="M22 6l-10 7L2 6"/></svg></div>
            <div>
              <h3>Get Involved</h3>
              <p>Know a beneficial session? Reach out and we'll consider adding it to the directory.</p>
              <a href="mailto:abooubaydah01@gmail.com" class="about-contact">Contact Us →</a>
            </div>
          </div>

          <div class="about-footer">
            <p>Made with care for the Ummah</p>
            <p class="dua">May Allah grant us Jannah</p>
          </div>
        </div>
      </div>
    </div>
  {/if}

</div>

<!-- ─── STYLES ──────────────────────────────────────────────── -->
<style>
  /* ── Tokens ── */
  :root {
    --paper:      #F4F1EA;
    --paper-raised:    #FBFAF6;
    --accent:     #2E6A55;
    --accent:  #2E6A55;
    --accent-wash: rgba(46, 106, 85, 0.12);
    --accent:     #2E6A55;
    --ink:    #18201C;
    --c60:      rgba(24, 32, 28, 0.6);
    --c30:      rgba(24, 32, 28, 0.3);
    --c12:      #FFFEFA;
    --c06:      var(--paper-raised);
    --line:   rgba(24, 32, 28, 0.08);
    --bmd:      rgba(24, 32, 28, 0.14);
    --r:        14px;
    --rpill:    100px;
  }

  /* ── Shell ── */
  .app {
    min-height: 100vh;
    background: var(--paper);
    background-image:
      radial-gradient(ellipse 70% 40% at 10% 5%,  rgba(46, 106, 85, 0.07) 0%, transparent 65%),
      radial-gradient(ellipse 50% 50% at 90% 95%, rgba(46, 106, 85, 0.05) 0%, transparent 60%);
    color: var(--ink);
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    padding-bottom: 6rem;
    position: relative;
    overflow-x: hidden;
  }

  /* ── Ambient orbs ── */
  .bg-orbs { position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
  .orb {
    position: absolute;
    border-radius: 50%;
    filter: blur(80px);
    opacity: .35;
  }
  .orb-gold  { width: 400px; height: 300px; top: -80px;  left: -100px; background: radial-gradient(circle, rgba(46, 106, 85, 0.5), transparent 70%); }
  .orb-sage  { width: 350px; height: 350px; bottom: -60px; right: -80px; background: radial-gradient(circle, rgba(46, 106, 85, 0.4), transparent 70%); }

  /* ── Navbar ── */
  .navbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: .875rem 1.25rem;
    position: sticky;
    top: 0;
    z-index: 100;
    background: rgba(251, 250, 246, 0.88);
    -webkit-backdrop-filter: blur(16px);
    backdrop-filter: blur(16px);
    border-bottom: 1px solid var(--line);
  }

  .brand { display: flex; align-items: center; gap: .625rem; }
  .logo  { height: 28px; width: auto; }
  .brand-name {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 1.1rem;
    font-weight: 500;
    letter-spacing: -.02em;
  }

  .nav-right { display: flex; align-items: center; gap: .5rem; }

  .icon-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 38px; height: 38px;
    border-radius: 10px;
    background: var(--c06);
    border: 1px solid var(--line);
    color: var(--c60);
    cursor: pointer;
    transition: background .15s, color .15s;
    text-decoration: none;
    position: relative;
    flex-shrink: 0;
  }
  .icon-btn:hover  { background: var(--c12); color: var(--ink); }
  .icon-btn svg    { width: 18px; height: 18px; }

  .nav-badge {
    position: absolute;
    top: -4px; right: -4px;
    background: var(--accent);
    color: var(--paper);
    font-size: .55rem;
    font-weight: 700;
    min-width: 16px; height: 16px;
    border-radius: 8px;
    display: flex; align-items: center; justify-content: center;
    padding: 0 3px;
  }

  /* ── Hero ── */
  .hero { padding: 1.1rem 1.25rem .9rem; }
  .hero-eyebrow {
    font-family: var(--font-ar);
    font-size: .78rem;
    color: var(--accent);
    margin-bottom: .2rem;
  }
  .hero-title {
    font-family: var(--font-sans);
    font-size: clamp(1.4rem, 5vw, 1.65rem);
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -.02em;
    color: var(--ink);
    margin-bottom: .15rem;
  }
  .hero-sub { font-size: .82rem; color: var(--ink-3); line-height: 1.45; }

  /* ── Search ── */
  .search-wrap, .search-row {
    padding: 0 1.25rem .875rem;
    display: flex;
    gap: .5rem;
    align-items: center;
  }

  .search-field, .search-bar {
    flex: 1;
    display: flex;
    align-items: center;
    gap: .6rem;
    background: var(--c06);
    border: 1.5px solid var(--line);
    border-radius: 12px;
    padding: 0 .875rem;
    height: 46px;
    transition: border-color .2s, background .2s;
    min-width: 0;
  }
  .search-field:focus-within, .search-bar:focus-within {
    border-color: var(--accent);
    background: rgba(46, 106, 85, 0.06);
  }
  .search-field > svg, .search-bar > svg { width: 17px; height: 17px; color: var(--c30); flex-shrink: 0; transition: color .2s; }
  .search-field:focus-within > svg, .search-bar:focus-within > svg { color: var(--accent); }

  .search-field input, .search-bar input {
    flex: 1; min-width: 0;
    background: none; border: none;
    color: var(--ink);
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    font-size: .875rem;
    outline: none;
  }
  .search-field input::placeholder, .search-bar input::placeholder { color: var(--c30); }

  .search-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(24, 32, 28, 0.15);
    border-top-color: var(--accent);
    border-radius: 50%;
    flex-shrink: 0;
    animation: spin .6s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
  .search-clear {
    background: none; border: none;
    color: var(--c30); cursor: pointer;
    display: flex; align-items: center;
    padding: 0; transition: color .15s; flex-shrink: 0;
  }
  .search-clear:hover { color: var(--ink); }
  .search-clear svg { width: 14px; height: 14px; }

  /* ── Filter panel ── */
  .filters {
    padding: 0 1.25rem .875rem;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .5rem;
  }
  .filters .clear-btn { grid-column: 1 / -1; }
  @media (min-width: 640px) {
    .filters { grid-template-columns: repeat(4, minmax(0, 1fr)) auto; }
    .filters .clear-btn { grid-column: auto; }
  }

  .clear-btn {
    padding: .5rem 1rem;
    background: var(--accent-wash);
    border: 1px solid rgba(46, 106, 85, 0.3);
    border-radius: 10px;
    color: var(--accent);
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    font-size: .8rem;
    font-weight: 600;
    cursor: pointer;
    transition: background .15s;
  }
  .clear-btn:hover { background: rgba(46, 106, 85, 0.2); }

  .results-count {
    padding: 0 1.25rem .5rem;
    font-size: .75rem;
    color: var(--c30);
  }

  /* ── Filter toggle button ── */
  .filter-toggle {
    flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    width: 46px; height: 46px;
    border-radius: 12px;
    background: var(--c06);
    border: 1.5px solid var(--line);
    color: var(--c60);
    cursor: pointer;
    transition: all .15s;
    position: relative;
  }
  .filter-toggle svg { width: 17px; height: 17px; }
  .filter-toggle:hover  { background: var(--c12); color: var(--ink); border-color: var(--bmd); }
  .filter-toggle.open   { background: var(--c12); color: var(--ink); border-color: var(--bmd); }
  .filter-toggle.active { border-color: rgba(46, 106, 85, 0.4); color: var(--accent); background: var(--accent-wash); }

  .filter-dot {
    position: absolute; top: 7px; right: 7px;
    width: 6px; height: 6px; border-radius: 50%;
    background: var(--accent);
  }

  /* ── Filter panel ── */
  .filter-panel {
    padding: 0 1.25rem .875rem;
    display: flex; flex-direction: column; gap: .625rem;
    animation: fadeUp .18s ease both;
  }

  .filter-group {
    display: flex; flex-direction: column; gap: .35rem;
  }

  .filter-label {
    font-size: .65rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: .07em;
    color: var(--c30);
    padding-left: .25rem;
  }

  .chips-row {
    display: flex; gap: .3rem;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .chips-row::-webkit-scrollbar { display: none; }

  .chip {
    display: inline-flex; align-items: center;
    white-space: nowrap;
    padding: .28rem .65rem;
    border-radius: var(--rpill);
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    font-size: .72rem; font-weight: 500;
    border: 1.5px solid var(--bmd);
    background: var(--c06); color: var(--c60);
    cursor: pointer; transition: all .15s; flex-shrink: 0;
  }
  .chip:hover  { border-color: var(--c30); color: var(--ink); }
  .chip.active { background: var(--accent); border-color: var(--accent); color: var(--paper); font-weight: 600; }

  .clear-all {
    align-self: flex-start;
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    font-size: .72rem; color: var(--accent);
    background: none; border: none; cursor: pointer;
    padding: .15rem 0; opacity: .8; transition: opacity .15s;
  }
  .clear-all:hover { opacity: 1; }

  /* ── Sessions / Teachers tabs ── */
  .view-tabs {
    margin: 0 1.25rem .75rem;
    display: grid; grid-template-columns: 1fr 1fr;
    padding: 3px;
    background: var(--paper-sunken);
    border-radius: 12px;
  }
  .view-tabs button {
    display: flex; align-items: center; justify-content: center; gap: .4rem;
    height: 36px;
    border: none; border-radius: 9px;
    background: none;
    font: inherit; font-size: .84rem; font-weight: 500;
    color: var(--ink-2);
    cursor: pointer;
    transition: background .2s, color .2s, box-shadow .2s;
  }
  .view-tabs button[aria-selected='true'] { background: var(--paper-raised); color: var(--ink); box-shadow: var(--shadow-1); }
  .tab-count { font-family: var(--font-mono); font-size: .68rem; color: var(--ink-3); }
  .view-tabs button[aria-selected='true'] .tab-count { color: var(--accent); }

  /* ── Teachers ── */
  .teacher-list {
    list-style: none; margin: 0; padding: 0;
    background: var(--paper-raised);
    border: 1px solid var(--line);
    border-radius: var(--r);
    overflow: hidden;
  }
  .teacher-list li { animation: fadeUp .4s cubic-bezier(.22,1,.36,1) both; animation-delay: var(--delay, 0ms); }
  .teacher-list li + li { border-top: 1px solid var(--line); }
  .teacher-row {
    width: 100%;
    display: flex; align-items: center; gap: .8rem;
    padding: .8rem .9rem;
    background: none; border: none;
    font: inherit; color: var(--ink); text-align: left;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: background .15s;
  }
  .teacher-row:hover, .teacher-row:focus-visible { background: var(--accent-wash); outline: none; }
  .t-avatar {
    flex-shrink: 0;
    width: 38px; height: 38px;
    display: grid; place-items: center;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent-deep);
    font-weight: 600; font-size: .8rem; letter-spacing: .02em;
  }
  .t-avatar.lg { width: 52px; height: 52px; font-size: 1.05rem; }
  .t-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: .15rem; }
  .t-name { font-size: .92rem; font-weight: 500; line-height: 1.3; }
  .t-meta { font-size: .74rem; color: var(--ink-3); line-height: 1.4; margin: 0; }
  .cap { text-transform: capitalize; }
  .t-chev { width: 16px; height: 16px; color: var(--ink-3); flex-shrink: 0; }

  .teacher-page { animation: fadeUp .35s cubic-bezier(.22,1,.36,1) both; }
  .back-link {
    display: inline-flex; align-items: center; gap: .2rem;
    margin: 0 0 .9rem -.3rem; padding: .35rem .5rem .35rem .3rem;
    background: none; border: none; border-radius: 8px;
    font: inherit; font-size: .82rem; font-weight: 500; color: var(--accent);
    cursor: pointer;
  }
  .back-link:hover { background: var(--accent-wash); }
  .back-link svg { width: 16px; height: 16px; }
  .teacher-head { display: flex; align-items: center; gap: .9rem; margin-bottom: 1.1rem; }
  .teacher-share { margin: -.25rem 0 1.1rem; }
  .season-tag {
    margin-right: auto; margin-left: .4rem;
    padding: .18rem .5rem; border-radius: 100px;
    font-size: .62rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase;
    color: var(--ink-2); background: var(--paper-sunken);
  }
  .season-note {
    margin: 0 0 .9rem; padding: .7rem .85rem;
    border-radius: 10px; background: var(--accent-wash);
    font-size: .82rem; color: var(--accent-deep); line-height: 1.45;
  }
  .teacher-name { font-size: 1.2rem; font-weight: 500; line-height: 1.25; letter-spacing: -.01em; margin: 0; }

  /* ── Results meta ── */
  .results-meta {
    font-size: .75rem;
    color: var(--c30);
    padding: 0 0 .75rem;
  }

  /* ── Content ── */
  .content { padding: 0 1.25rem; position: relative; z-index: 1; }

  /* ── Cards ── */
  .cards {
    display: flex;
    flex-direction: column;
    gap: .625rem;
  }

  @media (min-width: 640px) {
    .cards { display: grid; grid-template-columns: repeat(2, 1fr); gap: .75rem; }
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: .45rem;
    background: var(--c06);
    border: 1px solid var(--line);
    border-radius: var(--r);
    padding: .875rem 1rem;
    cursor: pointer;
    text-align: left;
    color: var(--ink);
    position: relative;
    overflow: hidden;
    -webkit-tap-highlight-color: transparent;
    transition: transform .2s cubic-bezier(.22,1,.36,1), box-shadow .2s, background .15s, border-color .15s;
    animation: fadeUp .45s cubic-bezier(.22,1,.36,1) both;
    animation-delay: var(--delay, 0ms);
  }
  .card::after { display: none; }
  .card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(24, 32, 28, 0.122);
    background: var(--c12);
    border-color: var(--bmd);
  }
  .card:active { transform: translateY(0); }

  /* ── Card top row ── */
  .card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: .5rem; }

  .cat-tag {
    display: inline-flex;
    align-items: center;
    padding: .18rem .5rem;
    border-radius: var(--rpill);
    font-size: .62rem;
    font-weight: 600;
    letter-spacing: .04em;
    text-transform: uppercase;
    /* fallback, then color-mix */
    background: rgba(46, 106, 85, 0.13);
    background: color-mix(in srgb, var(--cat, var(--accent)) 13%, transparent);
    color: var(--cat, var(--accent));
  }

  .save-btn {
    flex-shrink: 0;
    display: flex; align-items: center; justify-content: center;
    width: 28px; height: 28px;
    border-radius: 8px;
    background: none; border: none;
    color: var(--c30); cursor: pointer;
    transition: color .15s, background .15s;
    padding: 0;
  }
  .save-btn svg    { width: 15px; height: 15px; }
  .save-btn:hover  { color: var(--accent); background: var(--accent-wash); }
  .save-btn.saved  { color: var(--accent); }

  /* ── Card body ── */
  .card-title {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: .98rem;
    font-weight: 500;
    line-height: 1.35;
    letter-spacing: -.01em;
    color: var(--ink);
    margin: 0;
  }
  .card-lecturer { font-size: .8rem; color: var(--accent); margin: 0; }

  .card-meta { display: flex; flex-wrap: wrap; gap: .35rem .6rem; }
  .meta-chip {
    display: inline-flex; align-items: center; gap: .25rem;
    font-size: .7rem; color: var(--c30);
  }
  .meta-chip svg { width: 11px; height: 11px; flex-shrink: 0; }
  .meta-chip.lang {
    background: var(--c06);
    border: 1px solid var(--line);
    border-radius: 4px;
    padding: .1rem .35rem;
    text-transform: capitalize;
  }

  /* ── Skeleton ── */


  /* ── Empty state ── */
  .empty-state { text-align: center; padding: 4rem 1rem; }
  .empty-icon  { display: flex; justify-content: center; margin-bottom: .75rem; color: var(--ink-3); }
  .empty-icon :global(svg) { width: 32px; height: 32px; }
  .empty-label { font-size: .9rem; color: var(--c30); margin-bottom: 1.25rem; }
  .cta-btn {
    padding: .625rem 1.5rem;
    background: var(--accent);
    border: none;
    border-radius: var(--rpill);
    color: var(--paper);
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    font-size: .875rem;
    font-weight: 600;
    cursor: pointer;
    transition: background .15s;
  }
  .cta-btn:hover { background: var(--accent); }

  /* ── Load more ── */
  .load-more-btn {
    display: block; width: 100%; margin-top: 1.25rem;
    padding: .875rem;
    background: var(--c06);
    border: 1px solid var(--bmd);
    border-radius: var(--r);
    color: var(--c60);
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    font-size: .875rem;
    cursor: pointer;
    transition: background .15s, color .15s;
  }
  .load-more-btn:hover { background: var(--c12); color: var(--ink); }

  .load-more-wrap { display: flex; justify-content: center; padding: 1.5rem; }
  .dot-loader { display: flex; gap: .4rem; align-items: center; }
  .dot-loader i {
    display: block;
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--accent);
    animation: dotPulse 1.2s ease-in-out infinite;
    font-style: normal;
  }
  .dot-loader i:nth-child(2) { animation-delay: .2s; }
  .dot-loader i:nth-child(3) { animation-delay: .4s; }




  /* ── Overlay / Bottom sheet ── */
  .overlay {
    position: fixed; inset: 0;
    background: rgba(24, 32, 28, 0.245);
    display: flex; align-items: flex-end; justify-content: center;
    z-index: 1000;
    -webkit-backdrop-filter: blur(4px);
    backdrop-filter: blur(4px);
    animation: fadeIn .2s ease;
  }

  .sheet {
    background: var(--paper-raised);
    width: 100%;
    max-width: 600px;
    border-radius: 24px 24px 0 0;
    max-height: 88vh;
    overflow-y: auto;
    position: relative;
    animation: slideUp .35s cubic-bezier(.22,1,.36,1);
    border: 1px solid var(--line);
    border-bottom: none;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    -webkit-overflow-scrolling: touch;
  }

  .sheet-handle {
    width: 36px; height: 4px;
    background: var(--c12); border-radius: 2px;
    margin: .875rem auto 0;
    flex-shrink: 0;
  }

  .sheet-close {
    position: absolute;
    top: 1rem; right: 1rem;
    width: 32px; height: 32px;
    background: var(--c06);
    border: 1px solid var(--line);
    border-radius: 50%;
    color: var(--c60);
    cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: background .15s, color .15s;
    z-index: 10;
  }
  .sheet-close:hover { background: var(--c12); color: var(--ink); }
  .sheet-close svg { width: 14px; height: 14px; }

  /* ── Sheet header ── */
  .sheet-header {
    padding: 1.25rem 1.25rem .875rem;
    border-bottom: 1px solid var(--line);
    background: linear-gradient(180deg, color-mix(in srgb, var(--cat, var(--accent)) 6%, transparent), transparent);
    /* fallback */
    background: linear-gradient(180deg, rgba(46, 106, 85, 0.06), transparent);
    background: linear-gradient(180deg, color-mix(in srgb, var(--cat, var(--accent)) 6%, transparent), transparent);
  }
  .sheet-title {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 1.45rem;
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: -.02em;
    margin: .5rem 0 .3rem;
  }
  .sheet-lecturer {
    display: flex; flex-wrap: wrap; align-items: baseline; gap: .15rem .6rem;
    background: none; border: none; padding: 0; margin: 0;
    font: inherit; font-size: .9rem; color: var(--accent);
    text-align: left; cursor: pointer;
  }
  .sheet-lecturer-more {
    display: inline-flex; align-items: center; gap: .1rem;
    font-size: .72rem; font-weight: 500; color: var(--ink-3);
    border-bottom: 1px solid var(--line-strong);
  }
  .sheet-lecturer-more svg { width: 11px; height: 11px; }
  .sheet-lecturer:hover .sheet-lecturer-more { color: var(--accent); border-color: currentColor; }

  /* ── Sheet body ── */
  .sheet-body { padding: 1.25rem; }

  .sheet-summary {
    font-size: .875rem;
    color: var(--c60);
    line-height: 1.65;
    margin-bottom: 1.25rem;
  }

  /* ── Detail grid ── */
  .detail-grid {
    background: var(--c06);
    border: 1px solid var(--line);
    border-radius: var(--r);
    overflow: hidden;
    margin-bottom: 1.25rem;
  }
  .detail-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    padding: .7rem 1rem;
    border-bottom: 1px solid var(--line);
  }
  .detail-row:last-child { border-bottom: none; }
  .detail-label { font-size: .78rem; color: var(--c30); flex-shrink: 0; }
  .detail-val   { font-size: .85rem; color: var(--ink); font-weight: 500; text-align: right; }

  /* ── Join links ── */
  .join-section { margin-bottom: 1.25rem; }
  .join-label {
    font-size: .7rem;
    text-transform: uppercase;
    letter-spacing: .08em;
    color: var(--c30);
    font-weight: 600;
    margin-bottom: .625rem;
  }
  .join-links { display: flex; flex-direction: column; gap: .5rem; }
  .join-btn {
    display: flex; align-items: center; gap: .75rem;
    padding: .75rem 1rem;
    background: var(--accent-wash);
    border: 1px solid rgba(46, 106, 85, 0.2);
    border-radius: var(--r);
    color: var(--ink);
    text-decoration: none;
    font-size: .875rem; font-weight: 500;
    transition: background .15s, border-color .15s;
  }
  .join-btn:hover { background: rgba(46, 106, 85, 0.18); border-color: rgba(46, 106, 85, 0.35); }
  .join-platform {
    font-size: .68rem; color: var(--accent);
    font-weight: 600; text-transform: uppercase;
    letter-spacing: .05em; min-width: 56px;
  }

  /* ── Sheet actions ── */
  .sheet-actions {
    display: grid; grid-template-columns: 1fr 1fr; gap: .75rem;
    margin-top: 1.25rem;
  }

  .action-btn {
    display: flex; align-items: center; justify-content: center; gap: .4rem;
    padding: .875rem;
    border-radius: var(--r);
    font-family: 'IBM Plex Sans', system-ui, sans-serif;
    font-size: .85rem; font-weight: 600;
    cursor: pointer; border: none;
    transition: all .15s; width: 100%;
  }
  .action-btn svg { width: 17px; height: 17px; flex-shrink: 0; }

  .action-btn.secondary {
    background: var(--c06);
    border: 1px solid var(--bmd);
    color: var(--c60);
  }
  .action-btn.secondary:hover { background: var(--c12); color: var(--ink); }
  .action-btn.secondary.on {
    background: var(--accent-wash);
    border-color: rgba(46, 106, 85, 0.3);
    color: var(--accent);
  }
  .action-btn.primary { background: var(--accent); color: var(--paper); }
  .action-btn.primary:hover { background: var(--accent); }
  .action-btn.primary.saved {
    background: rgba(46, 106, 85, 0.15);
    border: 1px solid rgba(46, 106, 85, 0.35);
    color: var(--accent);
  }

  /* ── About modal ── */
  .about-header {
    padding: 2rem 1.25rem 1.25rem;
    text-align: center;
    border-bottom: 1px solid var(--line);
    background: linear-gradient(180deg, rgba(46, 106, 85, 0.06), transparent);
  }
  .about-logo-ring {
    width: 68px; height: 68px;
    border-radius: 20px;
    background: #fff;
    display: flex; align-items: center; justify-content: center;
    margin: 0 auto .875rem;
    box-shadow: 0 4px 24px rgba(24, 32, 28, 0.105);
  }
  .about-logo { width: 52px; height: 52px; object-fit: contain; border-radius: 14px; }
  .about-title {
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 1.6rem; font-weight: 500;
    letter-spacing: -.02em; margin-bottom: .3rem;
  }
  .about-sub { font-size: .85rem; color: var(--c60); }

  .about-card {
    display: flex; gap: .875rem; align-items: flex-start;
    background: var(--c06);
    border: 1px solid var(--line);
    border-radius: var(--r);
    padding: 1rem;
    margin-bottom: .75rem;
  }
  .about-card-icon { font-size: 1.4rem; flex-shrink: 0; margin-top: .1rem; }
  .about-card h3 { font-size: .9rem; font-weight: 600; margin-bottom: .35rem; color: var(--ink); }
  .about-card p  { font-size: .83rem; color: var(--c60); line-height: 1.6; }
  .about-card strong { color: var(--accent); }
  .about-contact {
    display: inline-block;
    margin-top: .5rem;
    font-size: .8rem;
    color: var(--accent);
    font-weight: 500;
    transition: opacity .15s;
  }
  .about-contact:hover { opacity: .75; }

  .about-footer {
    text-align: center;
    padding-top: .875rem;
    border-top: 1px solid var(--line);
    margin-top: .875rem;
  }
  .about-footer p { font-size: .75rem; color: var(--c30); }
  .dua { color: var(--accent); margin-top: .2rem; font-weight: 500; opacity: .8; }

  /* ── Keyframes ── */
  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(18px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes fadeIn {
    from { opacity: 0; }
    to   { opacity: 1; }
  }
  @keyframes slideUp {
    from { transform: translateY(100%); }
    to   { transform: translateY(0); }
  }
  @keyframes dotPulse {
    0%, 80%, 100% { opacity: .3; transform: scale(.8); }
    40%           { opacity: 1; transform: scale(1); }
  }

  /* ── Desktop tweaks ── */
  @media (min-width: 768px) {
    .sheet { border-radius: 24px; }
    .overlay { align-items: center; padding: 1rem; }
  }

</style>
