import { useRef, useState } from 'react'
import { INK, SEQ } from './theme'

/**
 * Grid of cells coloured by magnitude on one sequential hue; zero is a neutral
 * gray so gaps stand out. Scrolls sideways on narrow screens.
 * rows: [{ label, values: number[] }]  columns: string[]
 */
export default function Heatmap({ rows, columns, describe, highlightColumn }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values))
  // One bin per value up to 6 bins, spread evenly over the ramp (skipping its
  // lightest step so the first bin still reads against the "none" gray).
  const steps = Math.min(SEQ.length - 1, max)
  const bins = steps === 1
    ? [SEQ[3]]
    : Array.from({ length: steps }, (_, i) => {
        // Few levels: stay mid-ramp so neighbours differ without jumping to the extremes.
        const [lo, hi] = steps <= 3 ? [2, 5] : [1, SEQ.length - 1]
        return SEQ[Math.round(lo + (i * (hi - lo)) / (steps - 1))]
      })
  const colorFor = (v) => (v <= 0 ? INK.empty : bins[Math.min(steps - 1, Math.ceil((v / max) * steps) - 1)])
  const wrap = useRef(null)
  const [tip, setTip] = useState(null)

  const show = (e, text) => {
    const box = wrap.current.getBoundingClientRect()
    const cell = e.currentTarget.getBoundingClientRect()
    setTip({ text, x: cell.left - box.left + cell.width / 2, y: cell.top - box.top })
  }

  const legendValues = Array.from(new Set([0, ...Array.from({ length: steps }, (_, i) => Math.round(((i + 1) / steps) * max))]))

  return (
    <div ref={wrap} className="relative">
      <div className="overflow-x-auto">
        <div className="min-w-[620px]">
          <div className="grid gap-[2px]" style={{ gridTemplateColumns: `7.5rem repeat(${columns.length}, minmax(0, 1fr))` }}>
            <div />
            {columns.map((c, i) => (
              <div key={c} className={`pb-1 text-center text-[10px] tabular-nums ${i === highlightColumn ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>
                {i % 2 === 0 || i === highlightColumn ? c : ''}
              </div>
            ))}
            {rows.map((r) => [
              <div key={`${r.label}-label`} className="truncate pr-2 text-xs leading-6 text-slate-700">{r.label}</div>,
              ...r.values.map((v, i) => {
                const text = describe(r, i, v)
                return (
                  <div
                    key={`${r.label}-${i}`}
                    tabIndex={0}
                    aria-label={text}
                    onPointerEnter={(e) => show(e, text)}
                    onFocus={(e) => show(e, text)}
                    onPointerLeave={() => setTip(null)}
                    onBlur={() => setTip(null)}
                    className="h-6 rounded-[3px] outline-none hover:ring-2 hover:ring-slate-400 focus-visible:ring-2 focus-visible:ring-slate-600"
                    style={{ background: colorFor(v) }}
                  />
                )
              }),
            ])}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
        <span>People on duty</span>
        {legendValues.map((v) => (
          <span key={v} className="flex items-center gap-1">
            <span className="size-3 rounded-[3px]" style={{ background: colorFor(v) }} />
            {v}
          </span>
        ))}
      </div>
      {tip && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-slate-200 bg-surface px-2 py-1 text-xs whitespace-nowrap shadow-lg"
          style={{ left: tip.x, top: tip.y - 4 }}
          role="status"
        >
          {tip.text}
        </div>
      )}
    </div>
  )
}
