import { pagesOf } from './engine.js'

export function time(min) {
  const m = Math.max(5, Math.round(min / 5) * 5)
  const h = Math.floor(m / 60)
  return [h && `${h} hr`, m % 60 && `${m % 60} min`].filter(Boolean).join(' ')
}

export function amount(range) {
  const p = pagesOf(range)
  if (p < 1) return `${Math.round(p * 15)} lines`
  const n = Math.round(p * 10) / 10
  return `${n} ${n === 1 ? 'page' : 'pages'}`
}

export function span(days) {
  if (days < 60) return `${days} days`
  const months = Math.round(days / 30.44)
  const y = Math.floor(months / 12), m = months % 12
  return [y && `${y} ${y === 1 ? 'year' : 'years'}`, m && `${m} ${m === 1 ? 'month' : 'months'}`].filter(Boolean).join(' ')
}
