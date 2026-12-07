import { useState } from 'react'
import Tooltip from './Tooltip'
import { INK, fmtNumber, niceScale } from './theme'
import { useWidth } from './useWidth'

/** Column with a 4px rounded data end and a square base on the baseline. */
function columnPath(x, y, w, h, r = 4) {
  if (h <= 0) return ''
  r = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

/**
 * Vertical columns, grouped or stacked.
 * series: [{ key, label, color }]  - one colour per series, in slot order.
 * highlight: index of a column to emphasise on the axis (e.g. the current hour).
 */
export default function ColumnChart({
  data, xLabel, series, stacked = false, height = 200, formatValue = (v) => fmtNumber(v),
  tooltipTitle = xLabel, highlight, ariaLabel, labelWidth = 34, refLines = [],
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const m = { top: 10, right: 4, bottom: 24, left: 36 }
  const iw = Math.max(0, width - m.left - m.right)
  const ih = height
  const n = data.length
  const values = (d) => series.map((s) => d[s.key] ?? 0)
  const tops = data.map((d) => (stacked ? values(d).reduce((a, b) => a + b, 0) : Math.max(...values(d))))
  const { max, ticks } = niceScale(Math.max(...tops, ...refLines.map((r) => r.value), 0))
  const y = (v) => ih - (v / max) * ih
  const band = n ? iw / n : 0
  const GAP = 2
  const groupW = stacked
    ? Math.min(24, band * 0.7)
    : Math.min(series.length * 24 + (series.length - 1) * GAP, band * 0.8)
  const barW = stacked ? groupW : Math.max(1, (groupW - (series.length - 1) * GAP) / series.length)
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(iw / labelWidth))))

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 && (
        <svg width={width} height={ih + m.top + m.bottom} role="img" aria-label={ariaLabel} className="block overflow-visible">
          <g transform={`translate(${m.left},${m.top})`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={0} x2={iw} y1={y(t)} y2={y(t)} stroke={t === 0 ? INK.axis : INK.grid} />
                <text x={-6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={INK.secondary} className="tabular-nums">
                  {fmtNumber(t)}
                </text>
              </g>
            ))}
            {hover !== null && <rect x={hover * band} y={0} width={band} height={ih} fill={INK.hover} />}
            {data.map((d, i) => {
              const cx = i * band + band / 2
              let marks
              if (stacked) {
                let acc = 0
                const segs = series.map((s) => ({ s, v: d[s.key] ?? 0 })).filter((x) => x.v > 0)
                marks = segs.map(({ s, v }, j) => {
                  const top = y(acc + v)
                  const bottom = y(acc) - (acc > 0 ? GAP : 0) // 2px surface gap between segments
                  acc += v
                  const h = Math.max(0, bottom - top)
                  const x0 = cx - barW / 2
                  return j === segs.length - 1
                    ? <path key={s.key} d={columnPath(x0, top, barW, h)} fill={s.color} />
                    : <rect key={s.key} x={x0} y={top} width={barW} height={h} fill={s.color} />
                })
              } else {
                marks = series.map((s, j) => {
                  const v = d[s.key] ?? 0
                  const x0 = cx - groupW / 2 + j * (barW + GAP)
                  return <path key={s.key} d={columnPath(x0, y(v), barW, ih - y(v))} fill={s.color} />
                })
              }
              return <g key={i}>{marks}</g>
            })}
            {refLines.map((r) => (
              <g key={`ref${r.value}${r.label}`} pointerEvents="none">
                <line x1={0} x2={iw} y1={y(r.value)} y2={y(r.value)} stroke={INK.primary} strokeDasharray="4 3" strokeOpacity={0.6} />
                <text x={4} y={y(r.value) - 5} fontSize={11} fill={INK.primary} stroke={INK.surface} strokeWidth={3} style={{ paintOrder: 'stroke' }}>{r.label}</text>
              </g>
            ))}
            {data.map((d, i) =>
              (i % labelEvery === 0 && (highlight === undefined || Math.abs(i - highlight) >= labelEvery)) || i === highlight ? (
                <text
                  key={i} x={i * band + band / 2} y={ih + 16} textAnchor="middle" fontSize={11}
                  fill={i === highlight ? INK.primary : INK.secondary} fontWeight={i === highlight ? 600 : 400}
                >
                  {xLabel(d, i)}
                </text>
              ) : null,
            )}
            {/* Hit targets: the whole column band, larger than the painted mark. */}
            {data.map((d, i) => (
              <rect
                key={i} x={i * band} y={0} width={band} height={ih} fill="transparent" tabIndex={0}
                aria-label={`${tooltipTitle(d, i)}: ${series.map((s) => `${s.label} ${formatValue(d[s.key] ?? 0)}`).join(', ')}`}
                onPointerEnter={() => setHover(i)} onPointerMove={() => setHover(i)} onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                className="outline-none"
              />
            ))}
          </g>
        </svg>
      )}
      {hover !== null && data[hover] && (
        <Tooltip
          x={m.left + hover * band + band / 2}
          y={m.top + y(tops[hover])}
          width={width}
          title={tooltipTitle(data[hover], hover)}
          rows={[...series].reverse().map((s) => ({ label: s.label, color: s.color, value: formatValue(data[hover][s.key] ?? 0) }))}
        />
      )}
    </div>
  )
}
