/** Legend swatches mirror the mark: rect for bars, line for lines. Text stays in ink colours. */
export default function Legend({ items, shape = 'rect' }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {shape === 'line'
            ? <span className="h-0.5 w-4 rounded" style={{ background: it.color }} />
            : <span className="size-2.5 rounded-sm" style={{ background: it.color }} />}
          {it.label}
        </li>
      ))}
    </ul>
  )
}
