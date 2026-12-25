// Keeps the screen awake while reciting. Use inside onMount: onMount(stayAwake)
export function stayAwake() {
  let lock, gone = false
  const hold = async () => {
    if (document.visibilityState !== 'visible') return
    try {
      const l = await navigator.wakeLock?.request('screen')
      if (gone) l?.release()
      else lock = l
    } catch {}
  }
  hold()
  document.addEventListener('visibilitychange', hold)
  return () => { gone = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}) }
}

/** A short buzz for a repetition, a longer one when a set is complete. */
export function buzz(complete, tenth) {
  try { navigator.vibrate?.(complete ? [30, 60, 30] : tenth ? 30 : 10) } catch {}
}
