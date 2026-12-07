import { useState } from 'react'
import Tooltip from './Tooltip'
import { INK, fmtNumber, niceScale } from './theme'
import { useWidth } from './useWidth'

/**
 * Line chart with a crosshair that snaps to the nearest x. Nulls break the line.
 * series: [{ key, label, color }]. area: soft 10% wash under a single series.
 * refLines: [{ value, label }] dashed horizontal lines, e.g. a target.
 */
export default function LineChart({
  data, xLabel, series, height = 200, yMax, formatValue = (v) => fmtNumber(v, 1),
  tooltipTitle = xLabel, area = false, endLabel = true, ariaLabel, refLines = [],
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const m = { top: 12, right: endLabel ? 44 : 8, bottom: 24, left: 36 }
  const iw = Math.max(0, width - m.left - m.right)
  const ih = height
  const n = data.length
  const all = data.flatMap((d) => series.map((s) => d[s.key])).filter((v) => v !== null && v !== undefined)
  const { max, ticks } = niceScale(yMax ?? Math.max(...all, ...refLines.map((r) => r.value), 0))
  const x = (i) => (n <= 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v) => ih - (v / max) * ih
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(iw / 56))))

  const pathFor = (key) => {
    let d = ''
    let pen = false
    data.forEach((row, i) => {
      const v = row[key]
      if (v === null || v === undefined) { pen = false; return }
      d += `${pen ? 'L' : 'M'}${x(i)},${y(v)}`
      pen = true
    })
    return d
  }
  const areaFor = (key) => {
    const pts = data.map((r, i) => [i, r[key]]).filter(([, v]) => v !== null && v !== undefined)
    if (pts.length < 2) return ''
    return `M${x(pts[0][0])},${ih}` + pts.map(([i, v]) => `L${x(i)},${y(v)}`).join('') + `L${x(pts.at(-1)[0])},${ih}Z`
  }
  const pick = (px) => Math.max(0, Math.min(n - 1, Math.round(n <= 1 ? 0 : (px / iw) * (n - 1))))
  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    setHover(pick(e.clientX - box.left))
  }
  const onKey = (e) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(n - 1, (h ?? -1) + 1))
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? n) - 1))
    else return
    e.preventDefault()
  }

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 && (
        <svg width={width} height={ih + m.top + m.bottom} role="img" aria-label={ariaLabel} className="block overflow-visible">
          <g transform={`translate(${m.left},${m.top})`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={0} x2={iw} y1={y(t)} y2={y(t)} stroke={t === 0 ? INK.axis : INK.grid} />
                <text x={-6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={INK.secondary} className="tabular-nums">{fmtNumber(t, 1)}</text>
              </g>
            ))}
            {data.map((d, i) => ((i % labelEvery === 0 && n - 1 - i >= labelEvery) || i === n - 1) && (
              <text key={i} x={x(i)} y={ih + 16} textAnchor={i === n - 1 && n > 1 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize={11} fill={INK.secondary}>
                {xLabel(d, i)}
              </text>
            ))}
            {refLines.map((r) => (
              <g key={`ref${r.value}${r.label}`} pointerEvents="none">
                <line x1={0} x2={iw} y1={y(r.value)} y2={y(r.value)} stroke={INK.primary} strokeDasharray="4 3" strokeOpacity={0.6} />
                <text x={4} y={y(r.value) - 5} fontSize={11} fill={INK.primary} stroke={INK.surface} strokeWidth={3} style={{ paintOrder: 'stroke' }}>{r.label}</text>
              </g>
            ))}
            {area && series.length === 1 && <path d={areaFor(series[0].key)} fill={series[0].color} fillOpacity={0.1} />}
            {series.map((s) => (
              <path key={s.key} d={pathFor(s.key)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {endLabel && series.map((s) => {
              const i = data.findLastIndex((r) => r[s.key] !== null && r[s.key] !== undefined)
              if (i < 0) return null
              return (
                <g key={s.key}>
                  <circle cx={x(i)} cy={y(data[i][s.key])} r={4} fill={s.color} stroke={INK.surface} strokeWidth={2} />
                  <text x={x(i) + 8} y={y(data[i][s.key])} dy="0.32em" fontSize={11} fontWeight={600} fill={INK.primary}>
                    {formatValue(data[i][s.key])}
                  </text>
                </g>
              )
            })}
            {hover !== null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={0} y2={ih} stroke={INK.axis} />
                {series.map((s) => {
                  const v = data[hover][s.key]
                  return v === null || v === undefined ? null : (
                    <circle key={s.key} cx={x(hover)} cy={y(v)} r={4} fill={s.color} stroke={INK.surface} strokeWidth={2} />
                  )
                })}
              </g>
            )}
            <rect
              x={0} y={0} width={iw} height={ih} fill="transparent" tabIndex={0} className="outline-none focus-visible:outline-2"
              aria-label={`${ariaLabel}. Use left and right arrow keys to read values.`}
              onPointerMove={onMove} onPointerLeave={() => setHover(null)} onKeyDown={onKey} onBlur={() => setHover(null)}
            />
          </g>
        </svg>
      )}
      {hover !== null && (
        <Tooltip
          x={m.left + x(hover)}
          y={m.top + Math.min(...series.map((s) => (data[hover][s.key] == null ? ih : y(data[hover][s.key]))))}
          width={width}
          title={tooltipTitle(data[hover], hover)}
          rows={series.map((s) => ({ label: s.label, color: s.color, value: data[hover][s.key] == null ? 'No data' : formatValue(data[hover][s.key]) }))}
        />
      )}
    </div>
  )
}
