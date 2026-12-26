// Sets a printed page to the screen: one text size for the page, then each line
// spread, or slightly tightened, to run from edge to edge as it does in print.
const TIGHT = 0.1    // the most a word gap may shrink, in ems
const NARROW = 0.92  // the most a long line may be narrowed

/** The text size, and each line's word spacing and width scale. Widths in ems. */
export function fitLines(lines, width) {
  const least = Math.max(...lines.map(l => (l.width - TIGHT * l.gaps) * NARROW))
  const size = width / Math.max(least, 15)
  return {
    size,
    lines: lines.map(({ width: w, gaps, centred }) => {
      const room = width - w * size
      if (room >= 0) return { gap: centred || !gaps ? 0 : room / gaps, scale: 1 }
      const gap = gaps ? Math.max(room / gaps, -TIGHT * size) : 0
      return { gap, scale: Math.min(1, width / (w * size + gap * gaps)) }
    }),
  }
}

/** Svelte action for a page of `.line > span` rows. `key` changes with the page. */
export function fit(node) {
  const BASE = 20
  function run() {
    const width = node.clientWidth
    if (!width) return
    const rows = [...node.querySelectorAll('.line > span')]
    node.style.fontSize = BASE + 'px'
    for (const r of rows) { r.style.wordSpacing = '0px'; r.style.transform = 'none' }
    const { size, lines } = fitLines(rows.map(r => ({
      width: r.getBoundingClientRect().width / BASE,
      gaps: r.querySelectorAll('.gap').length,
      centred: r.parentNode.classList.contains('centred'),
    })), width)
    node.style.fontSize = size + 'px'
    // Fill the height when the whole page can fit, and scroll when it can't.
    const room = (node.parentNode.clientHeight - 20) / node.childElementCount
    node.style.setProperty('--row', Math.min(Math.max(room, size * 1.75), size * 2.7) + 'px')
    rows.forEach((r, i) => {
      for (const g of r.querySelectorAll('.gap')) g.style.wordSpacing = lines[i].gap + 'px'
      r.style.transform = lines[i].scale < 1 ? `scaleX(${lines[i].scale})` : 'none'
    })
  }
  const clear = () => { for (const g of node.querySelectorAll('.gap')) g.style.wordSpacing = '0px' }
  const again = () => { clear(); run() }
  const watch = new ResizeObserver(again)
  watch.observe(node.parentNode)
  document.fonts.addEventListener('loadingdone', again)
  run()
  return { update: again, destroy() { watch.disconnect(); document.fonts.removeEventListener('loadingdone', again) } }
}
