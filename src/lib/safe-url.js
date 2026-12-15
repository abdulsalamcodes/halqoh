// Join links come from the database. Only ever turn them into http(s) links,
// so a stored "javascript:" or "data:" address can't run code on click.
// A link saved without a scheme ("zoom.us/j/123") is treated as https.
export function safeLink(value) {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!raw) return null
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw.replace(/^\/+/, '')
  try {
    const url = new URL(withScheme)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

// PostgREST filter value for an ilike search, quoted so commas, brackets and
// other reserved characters in what someone types can't change the filter.
export function ilikeValue(text) {
  const escaped = String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return encodeURIComponent(`"*${escaped}*"`)
}
