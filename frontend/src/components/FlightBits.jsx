import { directionLabel, fmtTime } from '../lib/format'

export function DirectionTag({ direction }) {
  const tone = direction === 'arrival' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-brand-50 text-brand-700 ring-brand-200'
  return (
    <span
      title={direction === 'arrival' ? 'Arrival' : 'Departure'}
      className={`inline-block w-9 rounded px-1 py-0.5 text-center text-[10px] font-semibold tracking-wide ring-1 ring-inset ${tone}`}
    >
      {directionLabel(direction)}
    </span>
  )
}

/** Effective time, with the original schedule struck through when re-timed. */
export function FlightTime({ flight, showDate = false }) {
  return (
    <span className="font-mono tabular-nums">
      {fmtTime(flight.estimated_time || flight.scheduled_time)}
      {flight.estimated_time && (
        <span className="ml-1 text-xs text-slate-400 line-through">{fmtTime(flight.scheduled_time)}</span>
      )}
      {showDate && <span className="block text-xs text-slate-400">{flight.scheduled_time.slice(0, 10)}</span>}
    </span>
  )
}
