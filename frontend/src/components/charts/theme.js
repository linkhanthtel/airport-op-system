// Chart colour roles. Each value is a CSS variable defined in index.css,
// so charts follow the light/dark theme without re-rendering. The light
// values come from the validated reference palette (categorical slots 1-3
// pass the CVD and normal-vision checks on white; slots 2 and 3 are below
// 3:1 contrast, so every chart ships a legend and a table view). The dark
// values are the same hues stepped for the dark surface and validated
// against it. Assign slots in order; never generate extra hues.
export const SERIES = ['var(--viz-s1)', 'var(--viz-s2)', 'var(--viz-s3)']

// Sequential blue ramp for magnitude, e.g. heatmaps. Light runs light ->
// dark; dark mode flips the anchor so higher values are brighter.
export const SEQ = [1, 2, 3, 4, 5, 6, 7].map((i) => `var(--viz-seq-${i})`)

// Status colours are fixed (never themed) and always paired with text.
export const STATUS = { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d' }

export const INK = {
  primary: 'var(--viz-primary)',
  secondary: 'var(--viz-secondary)',
  grid: 'var(--viz-grid)',
  axis: 'var(--viz-axis)',
  muted: 'var(--viz-muted)',      // de-emphasis series (sparklines)
  empty: 'var(--viz-empty)',      // "none" cell
  hover: 'var(--viz-hover)',      // hovered column band
  surface: 'var(--viz-surface)',  // ring around markers
  track: 'var(--viz-track)',      // meter track
  trackOff: 'var(--viz-track-off)',
  success: 'var(--viz-success)',  // delta text, better
  danger: 'var(--viz-danger)',    // delta text, worse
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
