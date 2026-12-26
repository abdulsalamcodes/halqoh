// Focus and scroll handling for a full-screen or sheet dialog.
export function dialog(node, close) {
  const before = document.activeElement
  const overflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  node.focus()
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (e.key !== 'Tab') return
    e.stopPropagation() // one dialog can open on top of another
    const items = [...node.querySelectorAll('button:not(:disabled), select, input, a[href], summary')].filter(x => x.offsetParent)
    const first = items[0], last = items.at(-1)
    if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
  }
  node.addEventListener('keydown', onKey)
  return { destroy() { node.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; before?.focus?.() } }
}
