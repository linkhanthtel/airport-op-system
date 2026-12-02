import { useState } from 'react'
import { INK, SERIES } from './theme'
import { useWidth } from './useWidth'

/** Trend in the de-emphasis gray; the latest point in the accent. Hover reads a point. */
export default function Sparkline({ values, labels = [], format = (v) => v, height = 32 }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => v !== null && v !== undefined)
  if (pts.length < 2) return <div ref={ref} style={{ height }} />
  const lo = Math.min(...pts.map(([, v]) => v))
  const hi = Math.max(...pts.map(([, v]) => v))
  const pad = 4
  const x = (i) => pad + (i / (values.length - 1)) * Math.max(0, width - pad * 2)
  const y = (v) => pad + (hi === lo ? (height - pad * 2) / 2 : (1 - (v - lo) / (hi - lo)) * (height - pad * 2))
  const d = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i)},${y(v)}`).join('')
  const [li, lv] = pts.at(-1)
  const active = hover !== null && values[hover] != null ? hover : null

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width} height={height} className="block overflow-visible" aria-hidden="true"
          onPointerMove={(e) => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left
            setHover(Math.max(0, Math.min(values.length - 1, Math.round(((px - pad) / Math.max(1, width - pad * 2)) * (values.length - 1)))))
          }}
          onPointerLeave={() => setHover(null)}
        >
          <path d={d} fill="none" stroke={INK.muted} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(li)} cy={y(lv)} r={4} fill={SERIES[0]} stroke={INK.surface} strokeWidth={2} />
          {active !== null && (
            <>
              <line x1={x(active)} x2={x(active)} y1={0} y2={height} stroke={INK.axis} />
              <circle cx={x(active)} cy={y(values[active])} r={4} fill={SERIES[0]} stroke={INK.surface} strokeWidth={2} />
            </>
          )}
        </svg>
      )}
      {active !== null && (
        <div className="pointer-events-none absolute -top-1 right-0 -translate-y-full rounded border border-slate-200 bg-surface px-1.5 py-0.5 text-[11px] whitespace-nowrap shadow">
          <span className="font-semibold">{format(values[active])}</span> <span className="text-slate-500">{labels[active]}</span>
        </div>
      )}
    </div>
  )
}
