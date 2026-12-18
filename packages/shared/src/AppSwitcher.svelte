<script>
  // A small floating Maqsid button that opens the app sheet. It slides away
  // while scrolling down so it never sits on top of what you're reading.
  import { onMount } from 'svelte'
  import AppsSheet from './AppsSheet.svelte'
  import { ICONS } from './apps.js'

  // aboveNav: lift the button over an app's own bottom nav (Halqah).
  let { current, aboveNav = false } = $props()

  let open = $state(false)
  let hidden = $state(false)

  onMount(() => {
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 40
      if (y < 80 || atBottom || y < lastY - 6) hidden = false
      else if (y > lastY + 6) hidden = true
      lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  })
</script>

<button class="maqsid-fab" class:hidden class:above-nav={aboveNav} onclick={() => open = true} aria-label="Maqsid apps" aria-haspopup="dialog">
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {#each ICONS.home as d}<path {d} />{/each}
    <circle cx="12" cy="12" r="1.8" />
  </svg>
</button>

<AppsSheet bind:open {current} />

<style>
  .maqsid-fab {
    position: fixed; z-index: 90;
    right: max(1rem, env(safe-area-inset-right));
    bottom: calc(1rem + env(safe-area-inset-bottom));
    width: 46px; height: 46px; border-radius: 50%;
    display: grid; place-items: center;
    border: 1px solid rgba(24, 32, 28, .1);
    background: rgba(251, 250, 246, .9);
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
    box-shadow: 0 2px 6px rgba(24, 32, 28, .06), 0 10px 28px rgba(24, 32, 28, .12);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: transform .3s cubic-bezier(.4, 0, .2, 1), opacity .3s;
  }
  .maqsid-fab.above-nav { bottom: calc(5.4rem + env(safe-area-inset-bottom)); }
  .maqsid-fab svg { width: 21px; height: 21px; fill: var(--accent, #2E6A55); }
  .maqsid-fab svg circle { fill: var(--paper-raised, #FBFAF6); }
  .maqsid-fab:hover { border-color: rgba(46, 106, 85, .4); }
  .maqsid-fab:active { transform: scale(.92); }
  .maqsid-fab.hidden { transform: translateY(calc(100% + 2rem)); opacity: 0; pointer-events: none; }
  @media print { .maqsid-fab { display: none; } }
  @media (prefers-reduced-motion: reduce) { .maqsid-fab { transition: none; } }
</style>
