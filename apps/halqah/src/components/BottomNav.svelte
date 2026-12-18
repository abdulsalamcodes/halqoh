<script>
  // Halqah's bottom nav: the same four tabs on every page.
  // current: 'discover' | 'calendar' | 'saved' | 'about'
  import { onMount } from 'svelte'
  import AppSwitcher from '@maqsid/shared/AppSwitcher.svelte'

  let { current } = $props()

  const TABS = [
    { id: 'discover', href: '/', label: 'Discover', icon: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>' },
    { id: 'calendar', href: '/calendar.html', label: 'Calendar', icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>' },
    { id: 'saved', href: '/mysessions.html', label: 'Saved', icon: '<path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2v16z"/>' },
    { id: 'about', href: '/about.html', label: 'About', icon: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>' },
  ]

  // A dot on Saved when anything is saved. Pages announce changes with the
  // "halqah:saved" event; other tabs are covered by the "storage" event.
  let hasSaved = $state(false)
  function readSaved() {
    try { hasSaved = JSON.parse(localStorage.getItem('savedSessions') || '[]').length > 0 } catch { hasSaved = false }
  }

  onMount(() => {
    readSaved()
    window.addEventListener('halqah:saved', readSaved)
    window.addEventListener('storage', readSaved)
    return () => {
      window.removeEventListener('halqah:saved', readSaved)
      window.removeEventListener('storage', readSaved)
    }
  })
</script>

<nav class="bottom-nav" aria-label="Main navigation">
  {#each TABS as tab (tab.id)}
    <a
      href={tab.href}
      class="bnav-item"
      class:active={tab.id === current}
      aria-current={tab.id === current ? 'page' : undefined}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">{@html tab.icon}</svg>
      <span>{tab.label}</span>
      {#if tab.id === 'saved' && hasSaved}<span class="bnav-pip" aria-label="(has saved sessions)"></span>{/if}
    </a>
  {/each}
</nav>
<AppSwitcher current="halqah" aboveNav />

<style>
  .bottom-nav {
    display: flex;
    position: fixed;
    bottom: calc(.875rem + env(safe-area-inset-bottom, 0px));
    left: 50%;
    transform: translateX(-50%);
    background: rgba(251, 250, 246, 0.94);
    -webkit-backdrop-filter: blur(20px);
    backdrop-filter: blur(20px);
    border: 1px solid rgba(24, 32, 28, 0.14);
    border-radius: 100px;
    padding: .5rem .75rem;
    gap: .25rem;
    box-shadow: 0 8px 40px rgba(24, 32, 28, 0.175), inset 0 0 0 1px rgba(24, 32, 28, 0.04);
    z-index: 100;
  }

  .bnav-item {
    display: flex; flex-direction: column; align-items: center;
    gap: .18rem;
    padding: .4rem .875rem;
    border-radius: 40px;
    font-family: var(--font-sans);
    font-size: .62rem;
    font-weight: 500;
    color: rgba(24, 32, 28, 0.42);
    text-decoration: none;
    cursor: pointer;
    transition: color .2s, background .2s;
    position: relative;
    -webkit-tap-highlight-color: transparent;
  }
  .bnav-item svg { width: 19px; height: 19px; transition: transform .2s; }
  .bnav-item:hover,
  .bnav-item.active { color: var(--accent); background: var(--accent-wash); }
  .bnav-item.active svg { transform: scale(1.1); }

  .bnav-pip {
    position: absolute;
    top: 4px; right: 8px;
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--accent);
  }
</style>
