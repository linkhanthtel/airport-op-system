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

export function timeAgo(iso) {
  const d = parse(iso)
  if (!d) return ''
  const mins = Math.round((Date.now() - d.getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} h ago`
  return fmtDateTime(iso)
}

export const directionLabel = (d) => (d === 'arrival' ? 'ARR' : 'DEP')

export function fmtDay(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function fmtDuration(minutes) {
  if (minutes === null || minutes === undefined) return '—'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return m ? `${h} h ${m} min` : `${h} h`
}

export const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`
