import { geoDistance, geoInterpolate, geoOrthographic } from 'd3-geo'

/**
 * 3D globe helpers. The camera is { lon, lat, zoom, tilt }: it looks at
 * (lon, lat) from `tilt` degrees south of overhead, so the surface recedes
 * towards the horizon. Flights fly on arcs lifted above the surface.
 */
const DEG = 180 / Math.PI
export const TILT = 32
const FOCUS_Y = 0.6

export function makeProjection(cam, w, h) {
  const r = (cam.zoom * Math.min(w, h)) / 2
  const p = geoOrthographic()
    .scale(r)
    .rotate([-cam.lon, -(cam.lat - cam.tilt), 0])
    .translate([w / 2, h / 2])
    .clipAngle(90)
    .precision(0.4)
  const t = p([cam.lon, cam.lat])
  if (t) p.translate([w - t[0], h / 2 + (h * FOCUS_Y - t[1])])
  return p
}

/** Screen position of a point `alt` globe radii above the surface (orthographic: scale out from the centre). */
export function lifted(p, lonlat, alt) {
  const s = p(lonlat)
  if (!s) return null
  const [cx, cy] = p.translate()
  return [cx + (s[0] - cx) * (1 + alt), cy + (s[1] - cy) * (1 + alt)]
}

/** Cruise height grows with distance, so long flights arc higher. */
export const altitude = (distRad, t) => Math.min(0.14, 0.015 + distRad * 0.32) * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))

const ll = (a) => [a.lon, a.lat]

/** SVG path along the lifted arc from t0 to t1; segments behind the globe are skipped. */
export function arcPath(p, a, b, t0 = 0, t1 = 1, n = 48) {
  const interp = geoInterpolate(ll(a), ll(b))
  const d = geoDistance(ll(a), ll(b))
  let out = ''
  let pen = false
  const steps = Math.max(2, Math.round(n * Math.abs(t1 - t0)))
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps
    const xy = lifted(p, interp(t), altitude(d, t))
    if (!xy) { pen = false; continue }
    out += `${pen ? 'L' : 'M'}${xy[0].toFixed(1)} ${xy[1].toFixed(1)}`
    pen = true
  }
  return out
}

/** Where an aircraft is drawn: lifted position, heading, height, and its shadow on the ground. */
export function aircraftPose(p, a, b, progress) {
  const interp = geoInterpolate(ll(a), ll(b))
  const d = geoDistance(ll(a), ll(b))
  const t = Math.min(1, Math.max(0, progress))
  const here = interp(t)
  const xy = lifted(p, here, altitude(d, t))
  if (!xy) return null
  const back = lifted(p, interp(Math.max(0, t - 0.01)), altitude(d, t - 0.01)) ?? xy
  const ahead = lifted(p, interp(Math.min(1, t + 0.01)), altitude(d, t + 0.01)) ?? xy
  const ground = p(here) ?? xy
  return {
    x: xy[0], y: xy[1], gx: ground[0], gy: ground[1], alt: altitude(d, t), at: here,
    angle: Math.atan2(ahead[1] - back[1], ahead[0] - back[0]) * DEG,
  }
}

/** Camera that frames every airport, seen at the default tilt. */
export function fitCamera(airports, w, h, tilt = TILT) {
  if (!airports.length || !w) return null
  const lons = airports.map((a) => a.lon)
  const lats = airports.map((a) => a.lat)
  const cam = { lon: (Math.min(...lons) + Math.max(...lons)) / 2, lat: (Math.min(...lats) + Math.max(...lats)) / 2, tilt, zoom: 1 }
  if (airports.length === 1) return { ...cam, zoom: 8 }
  for (let i = 0; i < 4; i++) {
    const p = makeProjection(cam, w, h)
    const pts = airports.map((a) => p(ll(a))).filter(Boolean)
    const xs = pts.map((q) => q[0])
    const ys = pts.map((q) => q[1])
    const ew = Math.max(...xs) - Math.min(...xs) || 1
    const eh = Math.max(...ys) - Math.min(...ys) || 1
    cam.zoom = Math.min(40, Math.max(0.8, cam.zoom * Math.min((w * 0.62) / ew, (h * 0.56) / eh)))
  }
  return cam
}

export const globeView = (cam) => ({ ...cam, tilt: 0, zoom: 0.86 })

const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)

export function lerpCamera(a, b, k) {
  const e = ease(k)
  let dl = b.lon - a.lon
  if (dl > 180) dl -= 360
  if (dl < -180) dl += 360
  // Zoom eases on a log scale so flying in feels even.
  return {
    lon: a.lon + dl * e,
    lat: a.lat + (b.lat - a.lat) * e,
    tilt: a.tilt + (b.tilt - a.tilt) * e,
    zoom: Math.exp(Math.log(a.zoom) + (Math.log(b.zoom) - Math.log(a.zoom)) * e),
  }
}
