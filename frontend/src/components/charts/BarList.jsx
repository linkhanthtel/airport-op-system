import { SERIES } from './theme'

/**
 * Ranked horizontal bars, largest first, one hue. Each row: name, bar, value at the tip.
 * rows: [{ label, value, display, detail? }]
 */
export default function BarList({ rows, color = SERIES[0], max, emptyText = 'No data for this period.' }) {
  if (!rows.length) return <p className="py-6 text-sm text-slate-500">{emptyText}</p>
  const top = max ?? (Math.max(...rows.map((r) => r.value), 0) || 1)
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3 sm:grid-cols-[minmax(0,12rem)_1fr]">
          <div className="min-w-0">
            <div className="truncate text-sm" title={r.label}>{r.label}</div>
            {r.detail && <div className="truncate text-xs text-slate-500">{r.detail}</div>}
          </div>
          <div className="flex min-w-0 items-center gap-2" title={`${r.label}: ${r.display}`}>
            <div className="h-3 min-w-0 flex-1">
              <div
                className="h-full rounded-r"
                style={{ width: `${Math.max(r.value > 0 ? 1 : 0, (r.value / top) * 100)}%`, background: color }}
              />
            </div>
            <span className="w-16 shrink-0 text-right text-sm font-medium tabular-nums">{r.display}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}
