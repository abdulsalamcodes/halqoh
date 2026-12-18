<script>
  // Bottom sheet listing every Maqsid app. Used by multi-page apps (Halqah)
  // whose own nav has no room for the whole suite.
  import { APPS, ICONS, BRAND, appUrl } from './apps.js'

  let { open = $bindable(false), current } = $props()
</script>

<svelte:window onkeydown={e => { if (open && e.key === 'Escape') open = false }} />

{#if open}
  <div class="zs-overlay" onclick={() => open = false} role="presentation">
    <div class="zs-sheet" onclick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Maqsid apps" tabindex="-1">
      <div class="zs-grab"></div>
      <a class="zs-brand" href={appUrl('home')}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{#each ICONS.home as d}<path {d} />{/each}</svg>
        <span>{BRAND.name}<em lang="ar">{BRAND.ar}</em></span>
        <span class="zs-home">Home
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{#each ICONS.arrow as d}<path {d} />{/each}</svg>
        </span>
      </a>
      <ul class="zs-list">
        {#each APPS as a (a.id)}
          <li>
            <a href={appUrl(a.id)} class="zs-app" class:here={a.id === current} style="--c:{a.color}">
              <span class="zs-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  {#each ICONS[a.icon] as d}<path {d} />{/each}
                </svg>
              </span>
              <span class="zs-text">
                <strong>{a.name}<em lang="ar">{a.ar}</em></strong>
                <span>{a.tagline}</span>
              </span>
              {#if a.id === current}<span class="zs-here">Open</span>{:else}
                <svg class="zs-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{#each ICONS.arrow as d}<path {d} />{/each}</svg>
              {/if}
            </a>
          </li>
        {/each}
      </ul>
    </div>
  </div>
{/if}

<style>
  .zs-overlay {
    position: fixed; inset: 0; z-index: 300;
    display: flex; align-items: flex-end; justify-content: center;
    background: rgba(24, 32, 28, .28);
    animation: zs-fade .2s ease both;
  }
  .zs-sheet {
    width: 100%; max-width: 480px;
    padding: .6rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
    background: var(--paper, #F4F1EA); color: var(--ink, #18201C);
    font-family: var(--font-sans, 'IBM Plex Sans', sans-serif);
    border-radius: 24px 24px 0 0;
    box-shadow: 0 -12px 48px rgba(24, 32, 28, .14);
    animation: zs-up .32s cubic-bezier(.2, .7, .2, 1) both;
  }
  .zs-grab { width: 36px; height: 4px; border-radius: 4px; background: rgba(24, 32, 28, .16); margin: 0 auto 1rem; }
  .zs-brand {
    display: flex; align-items: center; gap: .45rem; padding-bottom: .9rem;
    font-size: 1.05rem; font-weight: 600; color: inherit; text-decoration: none;
    border-bottom: 1px solid rgba(24, 32, 28, .22);
  }
  .zs-brand > svg { width: 20px; height: 20px; fill: var(--accent, #2E6A55); }
  .zs-brand em, .zs-text em {
    font-style: normal; font-weight: 400; font-family: var(--font-ar, 'IBM Plex Sans Arabic', sans-serif);
    color: var(--ink-3, #858C86); margin-left: .45rem; font-size: .95em;
  }
  .zs-home {
    margin-left: auto; display: inline-flex; align-items: center; gap: .3rem;
    padding: .35rem .75rem; border-radius: 999px; border: 1px solid rgba(24, 32, 28, .16);
    font-size: .75rem; font-weight: 500; color: var(--ink-2, #4B544E);
  }
  .zs-home svg { width: 14px; height: 14px; }
  .zs-list { list-style: none; padding: 0; margin: 0; }
  .zs-list li { border-bottom: 1px solid rgba(24, 32, 28, .1); }
  .zs-app {
    display: flex; align-items: center; gap: .85rem;
    padding: .8rem 0; min-height: 68px; text-decoration: none; color: inherit;
    -webkit-tap-highlight-color: transparent;
  }
  .zs-icon {
    width: 42px; height: 42px; flex-shrink: 0; border-radius: 12px; display: grid; place-items: center;
    border: 1px solid rgba(24, 32, 28, .22); color: var(--ink, #18201C);
    transition: background .2s, color .2s, border-color .2s;
  }
  .zs-icon svg { width: 19px; height: 19px; }
  .zs-app:hover .zs-icon, .zs-app.here .zs-icon { background: var(--accent, #2E6A55); border-color: var(--accent, #2E6A55); color: var(--paper, #F4F1EA); }
  .zs-text { flex: 1; display: flex; flex-direction: column; gap: .05rem; min-width: 0; }
  .zs-text strong { font-size: 1rem; font-weight: 500; }
  .zs-text span { font-size: .8rem; color: var(--ink-2, #4B544E); }
  .zs-here {
    font-family: var(--font-mono, 'IBM Plex Mono', monospace); font-size: .62rem; letter-spacing: .04em; text-transform: uppercase;
    padding: .2rem .5rem; border-radius: 999px; background: var(--accent-soft, #DFE9E2); color: var(--accent-deep, #1F4D3D);
  }
  .zs-go { width: 18px; height: 18px; color: var(--ink-3, #858C86); transition: transform .25s, color .2s; }
  .zs-app:hover .zs-go { color: var(--accent, #2E6A55); transform: translateX(3px); }
  @keyframes zs-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes zs-up { from { transform: translateY(100%); } to { transform: none; } }
</style>
