<script>
  // A select that shows full option text and can be searched.
  // On phones it opens as a bottom sheet, on wider screens as a popover.
  // options: [{ value, label, hint? }]
  import { tick } from 'svelte'

  let {
    options = [],
    value = $bindable(),
    label = '',                 // what is being picked, e.g. "Speaker"
    searchable = options.length > 8,
    placeholder = 'Search…',
  } = $props()

  let open = $state(false)
  let query = $state('')
  let active = $state(0)
  let inputEl = $state(null)
  let listEl = $state(null)
  let triggerEl = $state(null)
  let alignRight = $state(false)
  const uid = 'ss-' + Math.random().toString(36).slice(2, 8)

  const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

  let current = $derived(options.find(o => o.value === value) ?? options[0])
  let shown = $derived.by(() => {
    const q = fold(query.trim())
    return q ? options.filter(o => fold(o.label).includes(q)) : options
  })

  async function show() {
    const r = triggerEl.getBoundingClientRect()
    alignRight = r.left + 320 > window.innerWidth - 12
    open = true
    query = ''
    active = Math.max(0, options.findIndex(o => o.value === value))
    await tick()
    if (searchable && matchMedia('(min-width: 640px)').matches) inputEl?.focus()
    else listEl?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' })
    if (!searchable) listEl?.focus()
  }

  function close(refocus = true) {
    open = false
    if (refocus) triggerEl?.focus()
  }

  function pick(o) {
    value = o.value
    close()
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
    else if (e.key === 'Enter' && shown[active]) { e.preventDefault(); pick(shown[active]) }
  }

  async function move(step) {
    if (!shown.length) return
    active = (active + step + shown.length) % shown.length
    await tick()
    listEl?.querySelector(`#${uid}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }

</script>

<div class="ss">
  <button
    bind:this={triggerEl}
    type="button"
    class="ss-trigger"
    class:set={current && current !== options[0]}
    aria-haspopup="listbox"
    aria-expanded={open}
    onclick={() => (open ? close() : show())}
  >
    {#if label}<span class="ss-label">{label}</span>{/if}
    <span class="ss-value">{current?.label}</span>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
  </button>

  {#if open}
    <div class="ss-backdrop" onclick={() => close()} aria-hidden="true"></div>
    <div class="ss-panel" class:right={alignRight} role="dialog" aria-label={label || 'Choose'} onkeydown={onKey} tabindex="-1">
      <div class="ss-grip" aria-hidden="true"></div>
      {#if label}<p class="ss-title">{label}</p>{/if}
      {#if searchable}
        <div class="ss-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input
            bind:this={inputEl}
            bind:value={query}
            oninput={() => (active = 0)}
            type="search"
            {placeholder}
            aria-controls={uid}
            aria-activedescendant={shown[active] ? `${uid}-${active}` : undefined}
            autocomplete="off"
          />
        </div>
      {/if}
      <ul id={uid} class="ss-list" role="listbox" bind:this={listEl} tabindex={searchable ? -1 : 0}>
        {#each shown as o, i (o.value)}
          <li
            id="{uid}-{i}"
            role="option"
            aria-selected={o.value === value}
            class:active={i === active}
            onclick={() => pick(o)}
            onkeydown={() => {}}
            onpointermove={() => (active = i)}
          >
            <span class="ss-opt">{o.label}</span>
            {#if o.hint}<span class="ss-hint">{o.hint}</span>{/if}
            {#if o.value === value}
              <svg class="ss-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>
            {/if}
          </li>
        {:else}
          <li class="ss-empty">No match for “{query}”</li>
        {/each}
      </ul>
    </div>
  {/if}
</div>

<style>
  .ss { position: relative; flex: 1; min-width: 140px; }

  .ss-trigger {
    width: 100%;
    display: flex; align-items: center; gap: .4rem;
    background: var(--paper-raised);
    border: 1.5px solid var(--line);
    border-radius: 10px;
    padding: .45rem .7rem;
    color: var(--ink);
    font: inherit; font-size: .8rem;
    text-align: left;
    cursor: pointer;
    transition: border-color .15s;
  }
  .ss-trigger:hover, .ss-trigger[aria-expanded='true'] { border-color: var(--line-strong); }
  .ss-trigger:focus-visible { outline: none; border-color: var(--accent); }
  .ss-trigger.set { border-color: rgba(46, 106, 85, .4); background: var(--accent-wash); }
  .ss-label { color: var(--ink-3); flex-shrink: 0; }
  .ss-value { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ss-trigger.set .ss-value { color: var(--accent-deep); font-weight: 500; }
  .ss-trigger svg { width: 14px; height: 14px; color: var(--ink-3); flex-shrink: 0; }

  .ss-backdrop { position: fixed; inset: 0; z-index: 900; background: rgba(24, 32, 28, .25); animation: ss-fade .2s ease; }

  .ss-panel {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 901;
    display: flex; flex-direction: column;
    max-height: 75vh;
    background: var(--paper-raised);
    border: 1px solid var(--line); border-bottom: none;
    border-radius: 22px 22px 0 0;
    padding: .5rem .75rem calc(.75rem + env(safe-area-inset-bottom, 0px));
    box-shadow: var(--shadow-2);
    animation: ss-up .3s cubic-bezier(.22, 1, .36, 1);
    outline: none;
  }
  .ss-grip { width: 36px; height: 4px; border-radius: 2px; background: var(--line-strong); margin: .1rem auto .6rem; }
  .ss-title { font-size: .72rem; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--ink-3); padding: 0 .5rem .5rem; }

  .ss-search {
    display: flex; align-items: center; gap: .5rem;
    margin: 0 .25rem .5rem;
    padding: 0 .75rem; height: 42px;
    background: var(--paper);
    border: 1.5px solid var(--line);
    border-radius: 10px;
  }
  .ss-search:focus-within { border-color: var(--accent); }
  .ss-search svg { width: 15px; height: 15px; color: var(--ink-3); flex-shrink: 0; }
  .ss-search input { flex: 1; min-width: 0; border: none; background: none; outline: none; font: inherit; font-size: 1rem; color: var(--ink); }
  .ss-search input::-webkit-search-cancel-button { display: none; }

  .ss-list { list-style: none; margin: 0; padding: 0; overflow-y: auto; overscroll-behavior: contain; outline: none; }
  .ss-list li {
    display: flex; align-items: center; gap: .6rem;
    padding: .7rem .75rem;
    border-radius: 10px;
    font-size: .9rem; line-height: 1.3;
    color: var(--ink);
    cursor: pointer;
  }
  .ss-list li.active { background: var(--accent-wash); }
  .ss-list li[aria-selected='true'] { color: var(--accent-deep); font-weight: 500; }
  .ss-opt { flex: 1; min-width: 0; }
  .ss-hint { font-size: .72rem; color: var(--ink-3); flex-shrink: 0; font-variant-numeric: tabular-nums; }
  .ss-check { width: 15px; height: 15px; color: var(--accent); flex-shrink: 0; }
  .ss-list li.ss-empty { color: var(--ink-3); cursor: default; justify-content: center; font-size: .85rem; }

  @media (min-width: 640px) {
    .ss-backdrop { background: transparent; animation: none; }
    .ss-panel {
      position: absolute; top: calc(100% + 6px); left: 0; right: auto; bottom: auto;
      width: max(100%, 320px); max-height: 360px;
      border: 1px solid var(--line); border-radius: 14px;
      padding: .5rem;
      animation: ss-drop .18s ease;
    }
    .ss-panel.right { left: auto; right: 0; }
    .ss-grip, .ss-title { display: none; }
    .ss-list li { padding: .55rem .65rem; font-size: .85rem; }
  }

  @keyframes ss-fade { from { opacity: 0 } }
  @keyframes ss-up { from { transform: translateY(100%) } }
  @keyframes ss-drop { from { opacity: 0; transform: translateY(-4px) } }
  @media (prefers-reduced-motion: reduce) { .ss-panel, .ss-backdrop { animation: none; } }
</style>
