<script>
  // "Share link" and "Poster" for a session or a teacher.
  // session: a session object; or teacher: { name, sessions }
  import { onDestroy } from 'svelte'
  import { sessionPath, teacherPath, sessionSlug, teacherSlug, sessionLine, plainName } from '../lib/links.js'

  let { session = null, teacher = null, compact = false } = $props()

  let copied = $state(false)
  let posterOpen = $state(false)
  let posterUrl = $state('')
  let posterFile = $state(null)
  let posterError = $state('')
  let canShareFile = $state(false)

  const path = $derived(session ? sessionPath(session) : teacherPath(teacher.name))
  const link = $derived(location.origin + path)
  const shareTitle = $derived(session ? `${session.title} — ${session.lecturer}` : `Classes with ${teacher.name}`)
  const shareText = $derived(
    session
      ? `${session.title}\nWith ${session.lecturer}\n${sessionLine(session)}`
      : `${teacher.sessions.length} ${teacher.sessions.length === 1 ? 'class' : 'classes'} with ${teacher.name} on Halqah`
  )
  const fileName = $derived(`halqah-${session ? sessionSlug(session) : teacherSlug(teacher.name)}.png`)

  async function shareLink() {
    if (navigator.share) {
      try { await navigator.share({ title: shareTitle, text: shareText, url: link }); return }
      catch (e) { if (e.name === 'AbortError') return }
    }
    try {
      await navigator.clipboard.writeText(link)
      copied = true
      setTimeout(() => (copied = false), 2000)
    } catch {
      prompt('Copy this link:', link)
    }
  }

  async function openPoster() {
    posterOpen = true
    posterError = ''
    if (posterUrl) return
    try {
      const { sessionPoster, teacherPoster } = await import('../lib/poster.js')
      const blob = session
        ? await sessionPoster(session, link)
        : await teacherPoster(teacher.name, teacher.sessions, link)
      posterFile = new File([blob], fileName, { type: 'image/png' })
      posterUrl = URL.createObjectURL(blob)
      canShareFile = !!navigator.canShare?.({ files: [posterFile] })
    } catch (e) {
      console.error(e)
      posterError = 'Sorry, the poster could not be made on this device.'
    }
  }

  async function sharePoster() {
    try {
      await navigator.share({ files: [posterFile], title: shareTitle, text: `${shareText}\n${link}` })
    } catch (e) {
      if (e.name !== 'AbortError') download()
    }
  }

  function download() {
    const a = document.createElement('a')
    a.href = posterUrl
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  function onKey(e) { if (e.key === 'Escape') posterOpen = false }

  // Show the poster above everything: move it to <body>, out of any
  // animated parent that would otherwise trap a fixed-position overlay.
  function portal(node) {
    document.body.appendChild(node)
    return { destroy: () => node.remove() }
  }

  onDestroy(() => posterUrl && URL.revokeObjectURL(posterUrl))
</script>

<svelte:window onkeydown={posterOpen ? onKey : null} />

<div class="share-bar" class:compact>
  <button type="button" class="share-btn" onclick={shareLink}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      {#if copied}<path d="M5 12l5 5 9-10"/>{:else}<path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/>{/if}
    </svg>
    {copied ? 'Link copied' : 'Share link'}
  </button>
  <button type="button" class="share-btn" onclick={openPoster}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>
    </svg>
    Poster
  </button>
</div>

{#if posterOpen}
  <div class="poster-overlay" use:portal role="dialog" aria-modal="true" aria-label="Poster" tabindex="-1">
    <button class="poster-backdrop" aria-label="Close" onclick={() => (posterOpen = false)}></button>
    <div class="poster-sheet">
      <div class="poster-head">
        <p class="poster-title">{session ? 'Session poster' : `Poster · ${plainName(teacher.name)}`}</p>
        <button class="poster-close" onclick={() => (posterOpen = false)} aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>

      <div class="poster-frame">
        {#if posterUrl}
          <img src={posterUrl} alt="Poster for {shareTitle}" />
        {:else if posterError}
          <p class="poster-msg">{posterError}</p>
        {:else}
          <p class="poster-msg">Making the poster…</p>
        {/if}
      </div>

      <div class="poster-actions">
        {#if canShareFile}
          <button class="poster-btn primary" onclick={sharePoster} disabled={!posterUrl}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 12v7a2 2 0 002 2h12a2 2 0 002-2v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>
            Share poster
          </button>
        {/if}
        <button class="poster-btn" class:primary={!canShareFile} onclick={download} disabled={!posterUrl}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v13"/><path d="M7 11l5 5 5-5"/><path d="M5 21h14"/></svg>
          Download
        </button>
      </div>
    </div>
  </div>
{/if}

<style>
  .share-bar { display: flex; gap: .5rem; }
  .share-btn {
    flex: 1;
    display: inline-flex; align-items: center; justify-content: center; gap: .45rem;
    height: 42px; padding: 0 1rem;
    background: var(--paper-raised);
    border: 1.5px solid var(--line);
    border-radius: 12px;
    font: inherit; font-size: .84rem; font-weight: 500;
    color: var(--ink);
    cursor: pointer;
    transition: border-color .15s, background .15s, color .15s;
  }
  .share-btn:hover { border-color: rgba(46, 106, 85, .4); color: var(--accent-deep); background: var(--accent-wash); }
  .share-btn svg { width: 16px; height: 16px; color: var(--accent); }
  .compact .share-btn { height: 38px; font-size: .8rem; }

  .poster-overlay {
    position: fixed; inset: 0; z-index: 1100;
    display: flex; align-items: flex-end; justify-content: center;
    animation: p-fade .2s ease;
  }
  .poster-backdrop {
    position: absolute; inset: 0; border: none; padding: 0;
    background: rgba(24, 32, 28, .45);
    -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);
    cursor: default;
  }
  .poster-sheet {
    position: relative;
    width: 100%; max-width: 520px; max-height: 94vh;
    display: flex; flex-direction: column; gap: .75rem;
    background: var(--paper-raised);
    border-radius: 22px 22px 0 0;
    padding: .9rem 1rem calc(1rem + env(safe-area-inset-bottom, 0px));
    box-shadow: var(--shadow-2);
    animation: p-up .3s cubic-bezier(.22, 1, .36, 1);
  }
  .poster-head { display: flex; align-items: center; justify-content: space-between; }
  .poster-title { font-size: .8rem; font-weight: 600; letter-spacing: .05em; text-transform: uppercase; color: var(--ink-3); margin: 0; }
  .poster-close {
    width: 34px; height: 34px; display: grid; place-items: center;
    border: none; border-radius: 50%; background: var(--paper-sunken); color: var(--ink-2); cursor: pointer;
  }
  .poster-close svg { width: 16px; height: 16px; }
  .poster-frame {
    flex: 1; min-height: 0;
    display: grid; place-items: center;
    aspect-ratio: 4 / 5; max-height: 66vh; margin: 0 auto; width: 100%;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 14px;
    overflow: hidden;
  }
  .poster-frame img { width: 100%; height: 100%; object-fit: contain; display: block; }
  .poster-msg { color: var(--ink-3); font-size: .85rem; padding: 2rem; text-align: center; }
  .poster-actions { display: flex; gap: .5rem; }
  .poster-btn {
    flex: 1;
    display: inline-flex; align-items: center; justify-content: center; gap: .45rem;
    height: 46px;
    border: 1.5px solid var(--line-strong);
    border-radius: 12px;
    background: var(--paper-raised);
    font: inherit; font-size: .88rem; font-weight: 500; color: var(--ink);
    cursor: pointer;
  }
  .poster-btn.primary { background: var(--accent); border-color: var(--accent); color: var(--paper); }
  .poster-btn:disabled { opacity: .5; cursor: default; }
  .poster-btn svg { width: 17px; height: 17px; }

  @media (min-width: 640px) {
    .poster-overlay { align-items: center; padding: 1rem; }
    .poster-sheet { border-radius: 22px; }
  }
  @keyframes p-fade { from { opacity: 0 } }
  @keyframes p-up { from { transform: translateY(100%) } }
  @media (prefers-reduced-motion: reduce) { .poster-overlay, .poster-sheet { animation: none; } }
</style>
