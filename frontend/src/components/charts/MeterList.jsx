import { INK, SERIES, STATUS } from './theme'

const TRACK = INK.track   // lighter step of the fill's own (blue) ramp
const FILL = SERIES[0]

/**
 * One ratio per row against its limit. Severity shows in the fill colour AND
 * a text label, never colour alone.
 * rows: [{ label, pct, detail, display?, disabledText? }]
 * levelText names the warning and critical states in words.
 */
export default function MeterList({ rows, warnAt = 60, criticalAt = 80, levelText = { warning: 'Busy', critical: 'Very busy' }, className = 'sm:grid-cols-2' }) {
  return (
    <ul className={`grid gap-x-8 gap-y-3 ${className}`}>
      {rows.map((r) => {
        const level = r.pct >= criticalAt ? 'critical' : r.pct >= warnAt ? 'warning' : null
        const fill = level ? STATUS[level] : FILL
        return (
          <li key={r.label} className="min-w-0">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">{r.label}</span>
              <span className="shrink-0 tabular-nums">
                {r.disabledText ?? r.display ?? `${Math.round(r.pct)}%`}
                {level && <span className="ml-1.5 text-xs font-medium text-slate-600">{levelText[level]}</span>}
              </span>
            </div>
            <div
              className="mt-1 h-2 overflow-hidden rounded-full"
              style={{ background: r.disabledText ? INK.trackOff : TRACK }}
              role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.pct)} aria-label={r.label}
            >
              {!r.disabledText && <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.pct)}%`, background: fill }} />}
            </div>
            {r.detail && <div className="mt-0.5 truncate text-xs text-slate-500">{r.detail}</div>}
          </li>
        )
      })}
    </ul>
  )
}
