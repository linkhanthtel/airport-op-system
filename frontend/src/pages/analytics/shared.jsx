import { SERIES, fmtNumber } from '../../components/charts/theme'
import { fmtDay } from '../../lib/format'

// Series colours follow the entity, the same on every tab and on the dashboard.
export const DIRECTION_SERIES = [
  { key: 'arrival', label: 'Arrivals', color: SERIES[0] },
  { key: 'departure', label: 'Departures', color: SERIES[1] },
]
export const PAX_SERIES = [
  { key: 'arriving', label: 'Arriving', color: SERIES[0] },
  { key: 'departing', label: 'Departing', color: SERIES[1] },
]
export const CHECKPOINT_SERIES = [
  { key: 'check_in', label: 'Check-in', color: SERIES[0] },
  { key: 'security', label: 'Security', color: SERIES[1] },
  { key: 'immigration', label: 'Immigration', color: SERIES[2] },
]

export const ON_TIME_MINUTES = 15

export const DELAY_REASON_LABEL = {
  airline: 'Airline operations',
  technical: 'Technical',
  handling: 'Ground handling',
  passenger: 'Passengers and baggage',
  weather: 'Weather',
  atc: 'Air traffic control',
  airport: 'Airport facilities',
  reactionary: 'Late inbound aircraft',
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const pad = (n) => String(n).padStart(2, '0')
/** 13.5 -> "13:30" */
export const clock = (h) => (h >= 24 ? '24:00' : `${pad(Math.floor(h))}:${pad(Math.round((h % 1) * 60) % 60)}`)
export const mins = (v) => (v === null || v === undefined ? '—' : `${fmtNumber(v, 1)} min`)
export const pct = (v) => (v === null || v === undefined ? '—' : `${fmtNumber(v, 1)}%`)
export const range = (s) => `${s.period.start}-${s.period.end}`

/** Responsive row of stat tiles: 1 column on small phones, up to `max` on wide screens. */
export function KpiGrid({ children, max = 5 }) {
  const wide = { 4: 'xl:grid-cols-4', 5: 'xl:grid-cols-5', 6: 'xl:grid-cols-3 2xl:grid-cols-6' }[max]
  return <div className={`grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-3 ${wide}`}>{children}</div>
}

/** Heading that splits a long tab into readable groups. */
export function Section({ title, children }) {
  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">{title}</h2>
      {children}
    </section>
  )
}

/** Shared tooltip body for one flight in a scatter. */
export function flightTip(p, rows) {
  return { title: `${p.flight}, ${p.airline}`, rows: [...rows, { label: 'Date', value: fmtDay(p.date) }] }
}
