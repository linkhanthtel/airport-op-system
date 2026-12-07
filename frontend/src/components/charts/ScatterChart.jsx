import { useMemo, useState } from 'react'
import Tooltip from './Tooltip'
import { INK, fmtNumber } from './theme'
import { useWidth } from './useWidth'

/** Clean axis bounds and ticks for any range (not only from zero). */
export function niceRange(lo, hi, count = 5) {
  if (!(hi > lo)) hi = lo + 1
  const raw = (hi - lo) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)
  const min = Math.floor(lo / step) * step
  const max = Math.ceil(hi / step) * step
  const ticks = []
  for (let v = min; v <= max + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000)
  return { min, max, ticks }
}

/** Least-squares line and Pearson r, or null with fewer than 3 points or no x spread. */
export function fitLine(points) {
  const n = points.length
  if (n < 3) return null
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0
  for (const p of points) { sx += p.x; sy += p.y; sxx += p.x * p.x; syy += p.y * p.y; sxy += p.x * p.y }
  const vx = n * sxx - sx * sx
  const vy = n * syy - sy * sy
  if (vx <= 0) return null
  const slope = (n * sxy - sx * sy) / vx
  return { slope, intercept: (sy - slope * sx) / n, r: vy > 0 ? (n * sxy - sx * sy) / Math.sqrt(vx * vy) : 0 }
}

// Small deterministic offset so points on whole-number x values don't stack into one dot.
const jitterFor = (i) => (((i * 2654435761) % 1000) / 1000 - 0.5)

/**
 * Scatter plot: one dot per observation, coloured by series (at most three).
 * points: [{ x, y, series, ... }]   series: [{ key, label, color }]
 * refLines: [{ axis: 'x' | 'y', value, label }]  e.g. a target or a capacity
 * tooltip(point) -> { title, rows: [{ label, value }] }
 */
export default function ScatterChart({
  points, series, height = 240, xTitle, yTitle, formatX = (v) => fmtNumber(v), formatY = (v) => fmtNumber(v),
  xDomain, yDomain, xTicks, refLines = [], trend = false, jitter = 0, tooltip, ariaLabel,
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const m = { top: yTitle ? 26 : 12, right: 12, bottom: 40, left: 44 }
  const iw = Math.max(0, width - m.left - m.right)
  const ih = height

  const shown = useMemo(() => {
    const keys = new Set(series.map((s) => s.key))
    return points.filter((p) => keys.has(p.series) && p.x != null && p.y != null)
  }, [points, series])

  const xs = shown.map((p) => p.x)
  const ys = shown.map((p) => p.y)
  const refX = refLines.filter((r) => r.axis === 'x').map((r) => r.value)
  const refY = refLines.filter((r) => r.axis !== 'x').map((r) => r.value)
  const X = xDomain
    ? { min: xDomain[0], max: xDomain[1], ticks: xTicks ?? niceRange(xDomain[0], xDomain[1]).ticks }
    : niceRange(Math.min(0, ...xs, ...refX), Math.max(1, ...xs.map((v) => v + jitter / 2), ...refX))
  const Y = yDomain
    ? { min: yDomain[0], max: yDomain[1], ticks: niceRange(yDomain[0], yDomain[1], 4).ticks }
    : niceRange(Math.min(0, ...ys, ...refY), Math.max(1, ...ys, ...refY), 4)
  const xTickList = xTicks ?? X.ticks
  const x = (v) => ((v - X.min) / (X.max - X.min)) * iw
  const y = (v) => ih - ((v - Y.min) / (Y.max - Y.min)) * ih
  const color = Object.fromEntries(series.map((s) => [s.key, s.color]))

  // Screen positions computed once per render; hover reads from these.
  const placed = shown.map((p, i) => ({ p, px: x(p.x + (jitter ? jitterFor(i) * jitter : 0)), py: y(p.y) }))
  const order = placed.map((_, i) => i).sort((a, b) => placed[a].px - placed[b].px)
  const fit = trend ? fitLine(shown) : null
  const xLabelEvery = Math.max(1, Math.ceil(xTickList.length / Math.max(2, Math.floor(iw / 48))))

  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const mx = e.clientX - box.left
    const my = e.clientY - box.top
    let best = null
    let bestD = 24 * 24 // hit radius well beyond the 4px mark
    placed.forEach((q, i) => {
      const d = (q.px - mx) ** 2 + (q.py - my) ** 2
      if (d < bestD) { bestD = d; best = i }
    })
    setHover(best)
  }
  const onKey = (e) => {
    if (!placed.length) return
    const pos = hover === null ? -1 : order.indexOf(hover)
    if (e.key === 'ArrowRight') setHover(order[Math.min(order.length - 1, pos + 1)])
    else if (e.key === 'ArrowLeft') setHover(order[Math.max(0, pos === -1 ? order.length - 1 : pos - 1)])
    else return
    e.preventDefault()
  }

  const tip = hover !== null && placed[hover] ? (tooltip ? tooltip(placed[hover].p) : {
    title: series.find((s) => s.key === placed[hover].p.series)?.label,
    rows: [{ label: xTitle, value: formatX(placed[hover].p.x) }, { label: yTitle, value: formatY(placed[hover].p.y) }],
  }) : null

  return (
    <div>
      <div ref={ref} className="relative w-full">
        {width > 0 && (
          <svg width={width} height={ih + m.top + m.bottom} role="img" aria-label={ariaLabel} className="block overflow-visible">
            <g transform={`translate(${m.left},${m.top})`}>
              {Y.ticks.map((t) => (
                <g key={`y${t}`}>
                  <line x1={0} x2={iw} y1={y(t)} y2={y(t)} stroke={t === 0 ? INK.axis : INK.grid} />
                  <text x={-6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={INK.secondary} className="tabular-nums">{formatY(t)}</text>
                </g>
              ))}
              <line x1={0} x2={0} y1={0} y2={ih} stroke={INK.axis} />
              {xTickList.map((t, i) => i % xLabelEvery === 0 && (
                <text key={`x${t}`} x={x(t)} y={ih + 16} textAnchor={i === 0 ? 'start' : 'middle'} fontSize={11} fill={INK.secondary} className="tabular-nums">
                  {formatX(t)}
                </text>
              ))}
              {xTitle && <text x={iw} y={ih + 34} textAnchor="end" fontSize={11} fill={INK.secondary}>{xTitle}</text>}
              {yTitle && <text x={-m.left} y={-14} fontSize={11} fill={INK.secondary}>{yTitle}</text>}

              {placed.map(({ p, px, py }, i) => (
                <circle
                  key={i} cx={px} cy={py} r={4} fill={color[p.series]} fillOpacity={0.8}
                  stroke={INK.surface} strokeWidth={3} style={{ paintOrder: 'stroke' }}
                />
              ))}

              {refLines.map((r) => r.axis === 'x' ? (
                <g key={`rx${r.value}${r.label}`} pointerEvents="none">
                  <line x1={x(r.value)} x2={x(r.value)} y1={0} y2={ih} stroke={INK.primary} strokeDasharray="4 3" strokeOpacity={0.6} />
                  <text x={x(r.value) - 4} y={10} textAnchor="end" fontSize={11} fill={INK.primary}>{r.label}</text>
                </g>
              ) : (
                <g key={`ry${r.value}${r.label}`} pointerEvents="none">
                  <line x1={0} x2={iw} y1={y(r.value)} y2={y(r.value)} stroke={INK.primary} strokeDasharray="4 3" strokeOpacity={0.6} />
                  <text x={iw - 4} y={y(r.value) - 5} textAnchor="end" fontSize={11} fill={INK.primary} stroke={INK.surface} strokeWidth={3} style={{ paintOrder: 'stroke' }}>{r.label}</text>
                </g>
              ))}

              {fit && (() => {
                const clampY = (v) => Math.max(Y.min, Math.min(Y.max, v))
                const x0 = X.min
                const x1 = X.max
                return (
                  <line
                    pointerEvents="none" x1={x(x0)} y1={y(clampY(fit.intercept + fit.slope * x0))}
                    x2={x(x1)} y2={y(clampY(fit.intercept + fit.slope * x1))} stroke={INK.primary} strokeWidth={2} strokeOpacity={0.7}
                  />
                )
              })()}

              {hover !== null && placed[hover] && (
                <circle pointerEvents="none" cx={placed[hover].px} cy={placed[hover].py} r={6} fill={color[placed[hover].p.series]} stroke={INK.primary} strokeWidth={2} />
              )}
              <rect
                x={0} y={0} width={iw} height={ih} fill="transparent" tabIndex={0} className="outline-none focus-visible:outline-2"
                aria-label={`${ariaLabel}. ${shown.length} points. Use left and right arrow keys to read points in order of ${xTitle ?? 'x'}.`}
                onPointerMove={onMove} onPointerLeave={() => setHover(null)} onKeyDown={onKey} onBlur={() => setHover(null)}
              />
            </g>
          </svg>
        )}
        {tip && (
          <Tooltip
            x={m.left + placed[hover].px} y={m.top + placed[hover].py} width={width} title={tip.title}
            rows={tip.rows}
          />
        )}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {!shown.length && 'No data for this period. '}
        {fit && <>Line: best fit across all points, correlation r = {fit.r.toFixed(2)} ({strength(fit.r)}).</>}
      </p>
    </div>
  )
}

function strength(r) {
  const a = Math.abs(r)
  const dir = r > 0 ? 'rises together' : 'moves opposite'
  if (a < 0.1) return 'no clear link'
  if (a < 0.3) return `weak, ${dir}`
  if (a < 0.6) return `moderate, ${dir}`
  return `strong, ${dir}`
}
