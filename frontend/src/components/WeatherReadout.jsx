import { fmtNumber } from './charts/theme'

/** Plain-language weather readout. Wind direction is a bearing in degrees, never an arrow. */
export default function WeatherReadout({ w, runway, className = 'sm:grid-cols-4 xl:grid-cols-7' }) {
  if (!w) return <p className="text-sm text-slate-500">No weather observations recorded.</p>
  const items = [
    ['Runway in use', runway ?? '—'],
    ['Wind', `${String(w.wind_dir_deg).padStart(3, '0')}° at ${w.wind_kt} kt${w.gust_kt ? `, gusts ${w.gust_kt}` : ''}`],
    ['Visibility', w.visibility_m >= 9999 ? '10 km or more' : `${fmtNumber(w.visibility_m / 1000, 1)} km`],
    ['Cloud base', w.ceiling_ft ? `${fmtNumber(w.ceiling_ft)} ft` : 'No low cloud'],
    ['Temperature', `${fmtNumber(w.temperature_c, 1)} °C`],
    ['Pressure (QNH)', `${fmtNumber(w.qnh_hpa)} hPa`],
    ['Conditions', w.condition],
  ]
  return (
    <dl className={`grid grid-cols-2 gap-x-4 gap-y-3 ${className}`}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-slate-500">{k}</dt>
          <dd className="truncate font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
