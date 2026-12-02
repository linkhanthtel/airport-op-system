import { labelize } from '../lib/format'

export const COLORS = {
  // flights
  scheduled: 'bg-slate-100 text-slate-700',
  delayed: 'bg-amber-100 text-amber-800',
  boarding: 'bg-sky-100 text-sky-800',
  departed: 'bg-indigo-100 text-indigo-800',
  arrived: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-rose-100 text-rose-700 line-through',
  // gates
  available: 'bg-emerald-100 text-emerald-800',
  maintenance: 'bg-amber-100 text-amber-800',
  closed: 'bg-slate-200 text-slate-600',
  // incidents
  open: 'bg-rose-100 text-rose-700',
  in_progress: 'bg-sky-100 text-sky-800',
  resolved: 'bg-emerald-100 text-emerald-800',
  low: 'bg-slate-100 text-slate-700',
  medium: 'bg-amber-100 text-amber-800',
  high: 'bg-orange-100 text-orange-800',
  critical: 'bg-rose-600 text-white',
  // alert severity
  info: 'bg-sky-100 text-sky-800',
  warning: 'bg-amber-100 text-amber-800',
  // roles
  admin: 'bg-violet-100 text-violet-800',
  operator: 'bg-slate-100 text-slate-700',
}

export default function Badge({ value, className = '' }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${COLORS[value] ?? 'bg-slate-100 text-slate-700'} ${className}`}
    >
      {labelize(value)}
    </span>
  )
}

/** Badge-styled <select> for quick status changes. */
export function StatusSelect({ value, options, onChange, disabled }) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={`cursor-pointer rounded-full border-0 py-0.5 pr-6 pl-2 text-xs font-medium focus:ring-2 focus:ring-sky-300 focus:outline-none ${COLORS[value] ?? 'bg-slate-100'}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-surface text-slate-900 no-underline">{labelize(o.value)}</option>
      ))}
    </select>
  )
}
