// Chart colour roles. Values come from the validated reference palette
// (categorical slots 1-3 pass the CVD and normal-vision checks on white;
// slots 2 and 3 are below 3:1 contrast, so every chart ships a legend and a
// table view). Assign slots in order; never generate extra hues.
export const SERIES = ['#257de0', '#f47230', '#00b894']

// Sequential blue ramp (light -> dark) for magnitude, e.g. heatmaps.
export const SEQ = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e']

export const STATUS = { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d' }

export const INK = {
  primary: '#191919',
  secondary: '#666666',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  muted: '#9ca3af',      // de-emphasis series (sparklines)
  empty: '#f1f1f1',      // "none" cell
  success: '#006c10',    // delta text, better
  danger: '#b42323',     // delta text, worse
}

/** Round an axis maximum up to a clean value and return evenly spaced ticks. */
export function niceScale(max, count = 4) {
  if (!(max > 0)) return { max: 1, ticks: [0, 1] }
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)
  const top = Math.ceil(max / step) * step
  const ticks = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return { max: top, ticks }
}

export function fmtNumber(v, digits = 0) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—'
  if (Math.abs(v) >= 10_000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K`
  return v.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}
