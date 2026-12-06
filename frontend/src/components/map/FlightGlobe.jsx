import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { geoDistance, geoGraticule10, geoPath } from 'd3-geo'
import { useWidth } from '../charts/useWidth'
import Tooltip from '../charts/Tooltip'
import { useTheme } from '../../theme/ThemeProvider'
import { fmtTime } from '../../lib/format'
import { loadWorldHigh, loadWorldLow, placeLabels } from './geo'
import { TILT, aircraftPose, arcPath, fitCamera, globeView, lerpCamera, makeProjection } from './globe'

/** Top-down airliner, nose pointing along +x, about 20px long. Exported for the legend. */
export const PLANE_PATH =
  'M10 0C10-.9 9-1.3 7.5-1.3H2.6L-2-8.6H-4.1L-1.6-1.3H-6.4L-8.5-4H-10L-8.8-1.2V1.2L-10 4H-8.5L-6.4 1.3H-1.6L-4.1 8.6H-2L2.6 1.3H7.5C9 1.3 10 .9 10 0Z'

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const ll = (a) => [a.lon, a.lat]

function useWorld() {
  const [world, setWorld] = useState({ lo: null, hi: null })
  useEffect(() => {
    let alive = true
    loadWorldLow().then((lo) => {
      if (!alive) return
      setWorld((w) => ({ ...w, lo }))
      loadWorldHigh().then((hi) => alive && setWorld((w) => ({ ...w, hi })))
    })
    return () => { alive = false }
  }, [])
  return world
}

/** Camera state with animated moves (fly-to) and a gentle spin in whole-globe view. */
function useCamera() {
  const [cam, setCam] = useState(null)
  const [moving, setMoving] = useState(false)
  const camRef = useRef(null)
  camRef.current = cam
  const raf = useRef(0)

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current)
    setMoving(false)
  }, [])

  const flyTo = useCallback((to, ms = 1400) => {
    cancelAnimationFrame(raf.current)
    const from = camRef.current
    if (!from || reducedMotion()) { setCam(to); setMoving(false); return }
    setMoving(true)
    const start = performance.now()
    const step = (now) => {
      const k = Math.min(1, (now - start) / ms)
      setCam(lerpCamera(from, to, k))
      if (k < 1) raf.current = requestAnimationFrame(step)
      else setMoving(false)
    }
    raf.current = requestAnimationFrame(step)
  }, [])

  const spin = useCallback(() => {
    cancelAnimationFrame(raf.current)
    if (reducedMotion()) return
    setMoving(true)
    let last = performance.now()
    const step = (now) => {
      const dt = (now - last) / 1000
      last = now
      setCam((c) => c && { ...c, lon: c.lon + dt * 6 })
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }, [])

  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  return { cam, setCam, moving, setMoving, flyTo, spin, stop }
}

function css(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

/**
 * 3D flight globe. The surface (ocean, land, borders, shading) is drawn on a
 * canvas; routes, airports, dotted flight tracks and the yellow aircraft are
 * an SVG layer on top, so they stay sharp and can be hovered, tapped and
 * reached with the keyboard.
 */
export default function FlightGlobe({
  airports = [], home, routes = [], aircraft = [], airline = null,
  selectedId = null, onSelect, height, compact = false, label = 'Flight globe',
}) {
  const [ref, width] = useWidth()
  const h = height ?? Math.round(Math.min(640, Math.max(340, width * 0.6)))
  const world = useWorld()
  const { resolved: theme } = useTheme()
  const canvasRef = useRef(null)
  const { cam, setCam, moving, setMoving, flyTo, spin, stop } = useCamera()
  const [hover, setHover] = useState(null)
  const [mode, setMode] = useState('region') // region | globe | custom
  const userMoved = useRef(false)
  const byCode = useMemo(() => Object.fromEntries(airports.map((a) => [a.iata, a])), [airports])
  const homeAp = byCode[home]

  const extentKey = airports.map((a) => a.iata).sort().join(',')
  const regionView = useMemo(
    () => fitCamera(airports, width, h, TILT),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [extentKey, width, h],
  )

  // First view: fly in from space to the network. Later resizes re-frame it.
  const introduced = useRef(false)
  useEffect(() => {
    if (!regionView) return
    if (!introduced.current) {
      introduced.current = true
      if (reducedMotion()) setCam(regionView)
      else {
        setCam({ lon: regionView.lon + 80, lat: 8, tilt: 0, zoom: 0.8 })
        requestAnimationFrame(() => flyTo(regionView, compact ? 1800 : 2400))
      }
    } else if (!userMoved.current && mode === 'region') {
      setCam(regionView)
    }
  }, [regionView]) // eslint-disable-line react-hooks/exhaustive-deps

  const projection = useMemo(() => (cam && width ? makeProjection(cam, width, h) : null), [cam, width, h])

  // ---- canvas: the globe itself
  useEffect(() => {
    const c = canvasRef.current
    if (!c || !projection) return
    const dpr = window.devicePixelRatio || 1
    if (c.width !== Math.round(width * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(width * dpr)
      c.height = Math.round(h * dpr)
    }
    const ctx = c.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, h)
    const [cx, cy] = projection.translate()
    const r = projection.scale()
    const sphere = () => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI) }

    // atmosphere
    let g = ctx.createRadialGradient(cx, cy, r * 0.97, cx, cy, r * 1.09)
    g.addColorStop(0, css('--map-glow'))
    g.addColorStop(1, css('--map-glow-end'))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.09, 0, 2 * Math.PI); ctx.fill()

    // ocean, lit from the upper left
    g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.5, r * 0.05, cx, cy, r)
    g.addColorStop(0, css('--map-water-hi'))
    g.addColorStop(1, css('--map-water'))
    ctx.fillStyle = g
    sphere(); ctx.fill()

    const path = geoPath(projection, ctx)
    ctx.beginPath(); path(geoGraticule10())
    ctx.strokeStyle = css('--map-graticule'); ctx.lineWidth = 0.7; ctx.stroke()

    const shapes = (moving || !world.hi) ? world.lo : world.hi
    if (shapes) {
      ctx.beginPath(); path(shapes.land)
      ctx.fillStyle = css('--map-land'); ctx.fill()
      ctx.beginPath(); path(shapes.borders)
      ctx.strokeStyle = css('--map-border'); ctx.lineWidth = 0.6; ctx.lineJoin = 'round'; ctx.stroke()
    }

    // limb shading: darker towards the edge, so it reads as a sphere
    g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.7, 'rgba(0,0,0,0)')
    g.addColorStop(1, css('--map-limb'))
    ctx.fillStyle = g
    sphere(); ctx.fill()
  }, [projection, world, theme, moving, width, h])

  // ---- drag to turn the globe
  const drag = useRef(null)
  const onPointerDown = (e) => {
    if (!cam || !projection) return
    stop()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, cam, r: projection.scale() }
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d) return
    const k = 180 / Math.PI / d.r
    setMoving(true)
    userMoved.current = true
    setMode('custom')
    setCam({ ...d.cam, lon: d.cam.lon - (e.clientX - d.x) * k, lat: Math.max(-75, Math.min(75, d.cam.lat + (e.clientY - d.y) * k)) })
  }
  const onPointerUp = () => {
    drag.current = null
    setMoving(false)
  }

  const zoomBy = (f) => {
    if (!cam) return
    userMoved.current = true
    setMode('custom')
    flyTo({ ...cam, zoom: Math.min(40, Math.max(0.6, cam.zoom * f)) }, 500)
  }
  const resetView = () => { userMoved.current = false; setMode('region'); regionView && flyTo(regionView) }
  const showGlobe = () => {
    if (!cam) return
    userMoved.current = true
    setMode('globe')
    flyTo(globeView(cam), 1200)
    window.setTimeout(() => spin(), reducedMotion() ? 0 : 1250)
  }

  // Selecting an aircraft turns the globe towards it.
  const lastSelected = useRef(null)
  useEffect(() => {
    if (!selectedId || selectedId === lastSelected.current) { lastSelected.current = selectedId; return }
    lastSelected.current = selectedId
    const f = aircraft.find((a) => a.id === selectedId)
    if (!f || !byCode[f.from] || !byCode[f.to] || !regionView || !cam) return
    const at = aircraftPose(makeProjection(cam, width, h), byCode[f.from], byCode[f.to], f.progress)?.at
    if (!at) return
    userMoved.current = true
    setMode('custom')
    flyTo({ lon: at[0], lat: at[1], tilt: TILT, zoom: Math.max(cam.zoom, regionView.zoom * 1.5) }, 1100)
  }, [selectedId]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- overlay geometry
  const groundPath = useMemo(() => (projection ? geoPath(projection) : null), [projection])
  const viewCenter = cam ? [cam.lon, cam.lat - cam.tilt] : null
  const visible = (p) => viewCenter && geoDistance(p, viewCenter) < Math.PI / 2 - 0.02
  const maxFlights = Math.max(1, ...routes.map((r) => r.flights))
  const servedBy = (r) => !airline || r.airlines?.some((a) => a.airline === airline)

  const points = useMemo(() => {
    if (!projection) return []
    const weight = Object.fromEntries(routes.map((r) => [r.airport, r.flights]))
    return airports
      .filter((a) => visible(ll(a)))
      .map((a) => {
        const [x, y] = projection(ll(a))
        return { id: a.iata, x, y, text: a.iata, weight: a.iata === home ? Infinity : weight[a.iata] ?? 0 }
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projection, airports, routes, home])
  const labels = useMemo(() => (moving ? {} : placeLabels(points, { first: home })), [points, home, moving])
  const lastLabels = useRef({})
  if (!moving) lastLabels.current = labels

  const planes = useMemo(() => {
    if (!projection) return []
    return aircraft
      .filter((f) => byCode[f.from] && byCode[f.to])
      .map((f) => {
        const pose = aircraftPose(projection, byCode[f.from], byCode[f.to], f.progress)
        return pose && {
          ...f, ...pose,
          flown: arcPath(projection, byCode[f.from], byCode[f.to], 0, f.progress),
          ahead: arcPath(projection, byCode[f.from], byCode[f.to], f.progress, 1),
        }
      })
      .filter(Boolean)
      .sort((a, b) => a.alt - b.alt)
  }, [projection, aircraft, byCode])

  const hovered = hover?.kind === 'plane' ? planes.find((p) => p.id === hover.id) : null
  const hoveredAirport = hover?.kind === 'airport' ? points.find((p) => p.id === hover.id) : null
  const routeFor = (code) => routes.find((r) => r.airport === code)
  const shownLabels = moving ? lastLabels.current : labels

  return (
    <div>
      <div
        ref={ref}
        className="relative w-full overflow-hidden rounded-md"
        style={{ height: h, background: 'radial-gradient(ellipse at 50% 30%, var(--map-space-1), var(--map-space-2))' }}
      >
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0" style={{ width, height: h }} />
        {projection && (
          <svg width={width} height={h} role="img" aria-label={label} className="absolute inset-0 touch-none select-none">
            <defs>
              <filter id="plane-shadow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="1.6" />
              </filter>
            </defs>
            <rect
              width={width} height={h} fill="transparent"
              className={drag.current ? 'cursor-grabbing' : 'cursor-grab'}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
            />

            {/* routes on the ground */}
            {homeAp && groundPath && (
              <g fill="none" strokeLinecap="round" pointerEvents="none" aria-hidden="true">
                {routes.map((r) => {
                  const other = byCode[r.airport]
                  if (!other || r.airport === home) return null
                  return (
                    <path
                      key={r.airport}
                      d={groundPath({ type: 'LineString', coordinates: [ll(homeAp), ll(other)] })}
                      stroke="var(--viz-s1)"
                      strokeWidth={0.8 + 2.4 * Math.sqrt(r.flights / maxFlights)}
                      strokeOpacity={servedBy(r) ? 0.45 : 0.1}
                      className="transition-[stroke-opacity] duration-300"
                    />
                  )
                })}
              </g>
            )}

            {/* airports */}
            <g>
              {points.map((p) => {
                const isHome = p.id === home
                const l = shownLabels[p.id]
                return (
                  <g key={p.id} onMouseEnter={() => setHover({ kind: 'airport', id: p.id })} onMouseLeave={() => setHover(null)}>
                    <circle cx={p.x} cy={p.y} r={10} fill="transparent" />
                    {isHome && <circle cx={p.x} cy={p.y} r={10} fill="none" stroke="var(--map-home)" strokeOpacity={0.35} className="map-pulse" />}
                    <circle cx={p.x} cy={p.y} r={isHome ? 5 : 3.2} fill={isHome ? 'var(--map-home)' : 'var(--map-airport)'} stroke="var(--map-halo)" strokeWidth={1.5} />
                    {l && (
                      <text
                        x={p.x + l.dx} y={p.y + l.dy} textAnchor={l.anchor} fontSize={11} fontWeight={isHome ? 700 : 600}
                        fill="var(--map-label)" stroke="var(--map-halo)" strokeWidth={3} paintOrder="stroke" strokeLinejoin="round"
                        pointerEvents="none"
                      >
                        {p.text}
                      </text>
                    )}
                  </g>
                )
              })}
            </g>

            {/* dotted flight tracks: flown part bright, the rest faint and flowing towards the destination */}
            <g fill="none" strokeLinecap="round" pointerEvents="none" aria-hidden="true">
              {planes.map((p) => {
                const dim = selectedId && p.id !== selectedId
                return (
                  <g key={p.id} opacity={dim ? 0.35 : 1} className="transition-opacity duration-300">
                    <path d={p.flown} stroke="var(--map-track)" strokeWidth={2.4} strokeDasharray="0.1 5.5" />
                    <path d={p.ahead} stroke="var(--map-track)" strokeOpacity={0.5} strokeWidth={2} strokeDasharray="0.1 5.5" className="map-flow" />
                  </g>
                )
              })}
            </g>

            {/* shadows on the ground */}
            <g pointerEvents="none" aria-hidden="true">
              {planes.map((p) => (
                <ellipse
                  key={p.id} cx={p.gx} cy={p.gy} rx={7 - p.alt * 12} ry={3 - p.alt * 6}
                  transform={`rotate(${p.angle} ${p.gx} ${p.gy})`}
                  fill="var(--map-shadow)" filter="url(#plane-shadow)"
                />
              ))}
            </g>

            {/* aircraft */}
            <g>
              {planes.map((p) => {
                const active = p.id === selectedId
                const scale = (compact ? 0.85 : 1) * (0.9 + p.alt * 4) * (active ? 1.35 : 1)
                const name = `${p.flight_number}, ${p.airline}, ${byCode[p.from].city} to ${byCode[p.to].city}, lands ${fmtTime(p.landing)}`
                return (
                  <g
                    key={p.id}
                    transform={`translate(${p.x} ${p.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={name}
                    aria-pressed={active}
                    className="cursor-pointer outline-none"
                    onClick={() => onSelect?.(active ? null : p.id)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect?.(active ? null : p.id))}
                    onMouseEnter={() => setHover({ kind: 'plane', id: p.id })}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover({ kind: 'plane', id: p.id })}
                    onBlur={() => setHover(null)}
                  >
                    <circle r={16} fill="transparent" />
                    {active && <circle r={15} fill="var(--map-plane)" fillOpacity={0.18} stroke="var(--map-plane)" strokeOpacity={0.7} className="map-pulse" />}
                    <g transform={`rotate(${p.angle}) scale(${scale})`}>
                      <path d={PLANE_PATH} fill="var(--map-plane)" stroke="var(--map-plane-edge)" strokeWidth={0.9} strokeLinejoin="round" />
                    </g>
                    {active && (
                      <text
                        y={-18} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--map-label)"
                        stroke="var(--map-halo)" strokeWidth={3} paintOrder="stroke" pointerEvents="none"
                      >
                        {p.flight_number}
                      </text>
                    )}
                  </g>
                )
              })}
            </g>
          </svg>
        )}

        {!world.lo && width > 0 && (
          <p className="absolute inset-x-0 bottom-2 text-center text-xs text-slate-500" role="status">Loading globe…</p>
        )}

        {hovered && (
          <Tooltip
            x={hovered.x} y={hovered.y - 12} width={width}
            title={`${hovered.flight_number} - ${hovered.airline}`}
            rows={[
              { label: 'route', value: `${hovered.from} to ${hovered.to}` },
              { label: 'flown', value: `${Math.round(hovered.progress * 100)}%` },
              { label: 'lands', value: fmtTime(hovered.landing) },
              ...(hovered.delay_min > 15 ? [{ label: 'late', value: `${hovered.delay_min} min` }] : []),
            ]}
          />
        )}
        {hoveredAirport && (
          <Tooltip
            x={hoveredAirport.x} y={hoveredAirport.y - 8} width={width}
            title={`${byCode[hoveredAirport.id].city} (${hoveredAirport.id})`}
            rows={[
              { label: byCode[hoveredAirport.id].name, value: hoveredAirport.id === home ? 'Home' : '' },
              ...(routeFor(hoveredAirport.id) ? [{ label: 'flights in period', value: routeFor(hoveredAirport.id).flights }] : []),
            ]}
          />
        )}
      </div>

      {!compact && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn-secondary px-3 py-1.5" onClick={() => zoomBy(1.5)}>Zoom in</button>
          <button className="btn-secondary px-3 py-1.5" onClick={() => zoomBy(1 / 1.5)}>Zoom out</button>
          <button className="btn-secondary px-3 py-1.5" onClick={resetView} aria-pressed={mode === 'region'}>Our network</button>
          <button className="btn-secondary px-3 py-1.5" onClick={showGlobe} aria-pressed={mode === 'globe'}>Whole globe</button>
          <span className="text-xs text-slate-500">Drag to turn the globe.</span>
        </div>
      )}
    </div>
  )
}

/** Legend: routes, airports, aircraft and the dotted flight track. */
export function MapLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      <li className="flex items-center gap-1.5">
        <span className="h-[3px] w-4 rounded" style={{ background: 'var(--viz-s1)', opacity: 0.6 }} />Route, thicker means more flights
      </li>
      <li className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: 'var(--map-home)' }} />Home airport</li>
      <li className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: 'var(--map-airport)' }} />Airport</li>
      <li className="flex items-center gap-1.5">
        <svg width="16" height="12" viewBox="-11 -9 22 18" aria-hidden="true">
          <path d={PLANE_PATH} fill="var(--map-plane)" stroke="var(--map-plane-edge)" strokeWidth={0.9} />
        </svg>
        Aircraft in the air
      </li>
      <li className="flex items-center gap-1.5">
        <svg width="22" height="6" aria-hidden="true">
          <line x1="2" y1="3" x2="20" y2="3" stroke="var(--map-track)" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 5.5" />
        </svg>
        Flight track
      </li>
    </ul>
  )
}
