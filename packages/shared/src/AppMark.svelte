<script>
  // An app's mark: its icon in paper on a pine tile. Matches the favicon.
  import { ICONS, getApp } from './apps.js'
  let { id, size = 28, class: cls = '' } = $props()
  const app = getApp(id)
</script>

<svg class="maqsid-mark {cls}" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={app?.name}>
  <rect width="64" height="64" rx="16" fill="var(--accent, #2E6A55)" />
  <g transform="translate(14 14) scale(1.5)" fill="none" stroke="var(--paper, #F4F1EA)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    {#each ICONS[app.icon] as d}<path {d} />{/each}
  </g>
</svg>
