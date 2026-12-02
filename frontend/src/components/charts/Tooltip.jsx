/**
 * Floating readout for a chart. Values lead (strong), names follow; each row is
 * keyed with a short stroke of its series colour. Clamped inside the chart box.
 */
export default function Tooltip({ x, y, width, title, rows }) {
  const W = 168
  const left = Math.min(Math.max(x - W / 2, 0), Math.max(0, width - W))
  return (
    <div
      className="pointer-events-none absolute z-10 rounded-md border border-slate-200 bg-surface px-3 py-2 text-xs shadow-lg"
      style={{ left, top: Math.max(0, y - 8), width: W, transform: 'translateY(-100%)' }}
      role="status"
    >
      <div className="mb-1 font-medium text-slate-500">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 py-0.5">
          {r.color && <span className="h-0.5 w-3 shrink-0 rounded" style={{ background: r.color }} />}
          <span className="font-semibold text-slate-900 tabular-nums">{r.value}</span>
          <span className="truncate text-slate-500">{r.label}</span>
        </div>
      ))}
    </div>
  )
}
