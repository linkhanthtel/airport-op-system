const pad = (n) => String(n).padStart(2, '0')

/** Backend uses naive local datetimes ("2026-11-30T14:30:00"). */
export const parse = (iso) => (iso ? new Date(iso) : null)

export function fmtTime(iso) {
  const d = parse(iso)
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—'
}

export function fmtDateTime(iso) {
  const d = parse(iso)
  if (!d) return '—'
  return `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ${fmtTime(iso)}`
}

export function toDateInput(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function toDateTimeInput(value) {
  if (!value) return ''
  const d = value instanceof Date ? value : new Date(value)
  return `${toDateInput(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function labelize(s) {
  if (!s) return ''
  const t = s.replaceAll('_', ' ')
  return t.charAt(0).toUpperCase() + t.slice(1)
}
