import { feature, mesh } from 'topojson-client'

const shapes = ({ default: topo }) => ({
  land: feature(topo, topo.objects.land),
  borders: mesh(topo, topo.objects.countries, (a, b) => a !== b),
})
let low
let high
/**
 * Country shapes from Natural Earth (via world-atlas), loaded on first use
 * as separate chunks: 1:110m for drawing while the globe moves, 1:50m at rest.
 */
export const loadWorldLow = () => (low ??= import('world-atlas/countries-110m.json').then(shapes))
export const loadWorldHigh = () => (high ??= import('world-atlas/countries-50m.json').then(shapes))

const ms = (iso) => new Date(iso).getTime()

/**
 * Aircraft in the air at time `t` (ms). In live mode the flight status must
 * agree: a departure must have departed, an arrival must not have landed.
 */
export function airborneAt(flights, t, { live = false } = {}) {
  const out = []
  for (const f of flights) {
    const a = ms(f.takeoff)
    const b = ms(f.landing)
    if (t < a || t >= b) continue
    if (live && (f.direction === 'departure' ? f.status !== 'departed' : f.status === 'arrived')) continue
    out.push({ ...f, progress: (t - a) / (b - a) })
  }
  return out.sort((x, y) => ms(x.landing) - ms(y.landing))
}

/**
 * Greedy label placement: try right, left, above, below; skip a label that
 * would overlap one already placed or another airport's dot.
 */
export function placeLabels(points, { charW = 7, h = 12, first } = {}) {
  const boxes = points.map((p) => ({ x0: p.x - 5, y0: p.y - 5, x1: p.x + 5, y1: p.y + 5, owner: p.id }))
  const order = [...points].sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : (b.weight ?? 0) - (a.weight ?? 0)))
  const placed = {}
  for (const p of order) {
    const w = p.text.length * charW
    const options = [
      { dx: 8, dy: 4, anchor: 'start', box: [p.x + 7, p.y - h / 2, p.x + 8 + w, p.y + h / 2] },
      { dx: -8, dy: 4, anchor: 'end', box: [p.x - 8 - w, p.y - h / 2, p.x - 7, p.y + h / 2] },
      { dx: 0, dy: -9, anchor: 'middle', box: [p.x - w / 2, p.y - 8 - h, p.x + w / 2, p.y - 7] },
      { dx: 0, dy: 17, anchor: 'middle', box: [p.x - w / 2, p.y + 7, p.x + w / 2, p.y + 8 + h] },
    ]
    for (const o of options) {
      const b = { x0: o.box[0], y0: o.box[1], x1: o.box[2], y1: o.box[3] }
      const others = boxes.filter((x) => x.owner !== p.id)
      if (!others.some((x) => !(b.x1 < x.x0 || b.x0 > x.x1 || b.y1 < x.y0 || b.y0 > x.y1))) {
        boxes.push({ ...b, owner: `label:${p.id}` })
        placed[p.id] = o
        break
      }
    }
  }
  return placed
}
