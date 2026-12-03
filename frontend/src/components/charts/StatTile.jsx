import { Link } from 'react-router-dom'
import Sparkline from './Sparkline'
import { INK } from './theme'

/**
 * Stat tile: label, value, optional delta vs a named period, optional trend.
 * delta: { change, unit, goodWhen: 'up' | 'down' | null, period, digits }
 * Better/worse is spelled out in words; colour only reinforces it.
 */
export function Delta({ change, unit = '', goodWhen = null, period, digits = 1 }) {
  if (change === null || change === undefined || Number.isNaN(change)) {
    return <span className="text-slate-400">No comparison for {period}</span>
  }
  const rounded = Number(change.toFixed(digits))
  if (rounded === 0) return <span className="text-slate-500">No change vs {period}</span>
  const sign = rounded > 0 ? '+' : '−'
  const magnitude = `${sign}${Math.abs(rounded).toLocaleString()}${unit}`
  if (!goodWhen) return <span className="text-slate-500">{magnitude} vs {period}</span>
  const better = goodWhen === 'up' ? rounded > 0 : rounded < 0
  return (
    <span style={{ color: better ? INK.success : INK.danger }}>
      <span className="font-medium">{magnitude}</span> {better ? 'better' : 'worse'} vs {period}
    </span>
  )
}

export default function StatTile({ label, value, sub, delta, trend, to }) {
  const body = (
    <>
      <div className="text-[11px] font-medium tracking-wide text-slate-500 uppercase sm:text-xs">{label}</div>
      <div className="mt-1 text-2xl font-semibold sm:text-3xl">{value}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-slate-500">{sub}</div>}
      {delta && <div className="mt-1 text-xs"><Delta {...delta} /></div>}
      {trend && <div className="mt-2"><Sparkline {...trend} /></div>}
    </>
  )
  const cls = 'card block min-w-0 p-4 sm:p-5'
  return to ? <Link to={to} className={`${cls} transition hover:border-brand-300 hover:shadow`}>{body}</Link> : <div className={cls}>{body}</div>
}
