import { useEffect, useMemo, useRef, useState } from 'react'
import { useFlightPaths, useRouteNetwork } from '../api/map'
import ChartCard from '../components/charts/ChartCard'
import FlightGlobe, { MapLegend } from '../components/map/FlightGlobe'
import TableCard from '../components/charts/TableCard'
import { airborneAt } from '../components/map/geo'
import { PageHeader } from '../components/ui'
import { fmtTime } from '../lib/format'

const RANGES = [7, 14, 30]
const SPEEDS = [
  { value: 10, label: '10 min per second' },
  { value: 30, label: '30 min per second' },
  { value: 60, label: '1 hour per second' },
]
const pad = (n) => String(n).padStart(2, '0')
const clockLabel = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(Math.floor(min) % 60)}`

function Segmented({ label, value, options, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors duration-200 ${value === o.value ? 'bg-raised font-medium shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Clock for the map: the server's "now" in live mode, or a replay of today. */
function useMapClock(mode, clockOffset, dayStart) {
  const [now, setNow] = useState(() => Date.now() + (clockOffset ?? 0))
  const [minute, setMinute] = useState(() => new Date().getHours() * 60 + new Date().getMinutes())
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(30)

  useEffect(() => {
    if (mode !== 'live') return
    const tick = () => setNow(Date.now() + (clockOffset ?? 0))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [mode, clockOffset])

  const last = useRef(null)
  useEffect(() => {
    if (mode !== 'replay' || !playing) return
    let raf
    const step = (ts) => {
      const dt = last.current == null ? 0 : (ts - last.current) / 1000
      last.current = ts
      setMinute((m) => {
        const next = m + dt * speed
        if (next >= 1439) { setPlaying(false); return 1439 }
        return next
      })
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); last.current = null }
  }, [mode, playing, speed])

  const t = mode === 'live' ? now : dayStart + minute * 60_000
  return { t, minute, setMinute, playing, setPlaying, speed, setSpeed }
}

function ReplayControls({ clock }) {
  const { minute, setMinute, playing, setPlaying, speed, setSpeed } = clock
  return (
    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex items-center gap-3">
        <button
          className="btn-primary w-20"
          onClick={() => { if (minute >= 1439) setMinute(0); setPlaying((p) => !p) }}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <span className="w-12 text-lg font-semibold tabular-nums" aria-live="off">{clockLabel(minute)}</span>
      </div>
      <input
        type="range" min={0} max={1439} step={1} value={Math.floor(minute)}
        onChange={(e) => setMinute(Number(e.target.value))}
        aria-label="Time of day" aria-valuetext={clockLabel(minute)}
        className="h-2 flex-1 cursor-pointer accent-brand-600"
      />
      <select className="input w-auto py-1.5" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Replay speed">
        {SPEEDS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
      </select>
    </div>
  )
}

function InTheAir({ aircraft, airports, selectedId, onSelect, live }) {
  const byCode = Object.fromEntries(airports.map((a) => [a.iata, a]))
  return (
    <section className="card flex min-h-0 flex-col p-4 sm:p-5">
      <h2 className="font-medium">In the air</h2>
      <p className="mt-0.5 text-sm text-slate-500">
        {aircraft.length === 0 ? `No aircraft in the air ${live ? 'right now' : 'at this time'}.` : `${aircraft.length} aircraft, next to land first.`}
      </p>
      <ul className="mt-3 -mx-2 flex-1 space-y-1 overflow-y-auto max-h-[420px]">
        {aircraft.map((f) => {
          const active = f.id === selectedId
          return (
            <li key={f.id}>
              <button
                onClick={() => onSelect(active ? null : f.id)}
                aria-pressed={active}
                className={`w-full rounded-md px-2 py-2 text-left transition-colors duration-150 ${active ? 'bg-brand-50 ring-1 ring-brand-200' : 'hover:bg-slate-50'}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{f.flight_number}</span>
                  <span className="text-xs text-slate-500 tabular-nums">Lands {fmtTime(f.landing)}</span>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-xs text-slate-500">
                  <span className="truncate">{f.airline}</span>
                  <span className="shrink-0">{byCode[f.from]?.city ?? f.from} to {byCode[f.to]?.city ?? f.to}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(f.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${f.flight_number} flight progress`}>
                  <div className="h-full rounded-full" style={{ width: `${f.progress * 100}%`, background: 'var(--viz-s1)' }} />
                </div>
                {f.delay_min > 15 && <div className="mt-1 text-xs font-medium text-amber-700">Running {f.delay_min} min late</div>}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function AirlineCards({ airlines, inAir, selected, onSelect, days }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Airlines, last {days} days</h2>
        {selected && <button className="btn-ghost px-2 py-1 text-sm" onClick={() => onSelect(null)}>Show all airlines</button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {airlines.map((a) => {
          const active = selected === a.airline
          const dim = selected && !active
          return (
            <button
              key={a.airline}
              onClick={() => onSelect(active ? null : a.airline)}
              aria-pressed={active}
              className={`card p-4 text-left transition-[opacity,box-shadow,border-color] duration-200 hover:border-slate-300 ${active ? 'border-brand-500 ring-1 ring-brand-500' : ''} ${dim ? 'opacity-60' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{a.airline}</span>
                {inAir[a.airline] > 0 && <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{inAir[a.airline]} in the air</span>}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div><dt className="text-xs text-slate-500">Flights</dt><dd className="font-semibold tabular-nums">{a.flights}</dd></div>
                <div><dt className="text-xs text-slate-500">On time</dt><dd className="font-semibold tabular-nums">{a.on_time_pct == null ? '—' : `${a.on_time_pct}%`}</dd></div>
                <div><dt className="text-xs text-slate-500">Avg delay</dt><dd className="font-semibold tabular-nums">{a.avg_delay_min == null ? '—' : `${a.avg_delay_min} min`}</dd></div>
              </dl>
              <div className="mt-3 text-xs text-slate-500">Flies to {a.routes.length ? a.routes.join(', ') : 'no mapped airports'}</div>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default function MapPage() {
  const [days, setDays] = useState(14)
  const [mode, setMode] = useState('live')
  const [airline, setAirline] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const network = useRouteNetwork(days)
  const paths = useFlightPaths()

  const dayStart = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() }, [])
  const clock = useMapClock(mode, paths.data?.clockOffset, dayStart)

  const airports = useMemo(() => {
    const all = new Map()
    for (const a of [...(network.data?.airports ?? []), ...(paths.data?.airports ?? [])]) all.set(a.iata, a)
    return [...all.values()]
  }, [network.data, paths.data])
  const home = network.data?.home ?? paths.data?.home

  const allAircraft = useMemo(
    () => airborneAt(paths.data?.flights ?? [], clock.t, { live: mode === 'live' }),
    [paths.data, clock.t, mode],
  )
  const aircraft = airline ? allAircraft.filter((f) => f.airline === airline) : allAircraft
  const inAir = useMemo(() => allAircraft.reduce((m, f) => ({ ...m, [f.airline]: (m[f.airline] ?? 0) + 1 }), {}), [allAircraft])

  // Drop the selection once that aircraft has landed or is filtered out.
  useEffect(() => {
    if (selectedId && !aircraft.some((f) => f.id === selectedId)) setSelectedId(null)
  }, [aircraft, selectedId])

  const routes = network.data?.routes ?? []
  const unplaced = network.data?.unplaced ?? []
  const byCode = Object.fromEntries(airports.map((a) => [a.iata, a]))

  return (
    <div className="space-y-6">
      <PageHeader title="Route map" subtitle="Where our airlines fly, and the aircraft in the air.">
        <Segmented
          label="Map mode" value={mode} onChange={(m) => { setMode(m); clock.setPlaying(false) }}
          options={[{ value: 'live', label: 'Live' }, { value: 'replay', label: 'Replay today' }]}
        />
        <Segmented label="Route period" value={days} onChange={setDays} options={RANGES.map((d) => ({ value: d, label: `${d} days` }))} />
      </PageHeader>

      <ChartCard
        title={mode === 'live' ? `Live at ${clockLabel(new Date(clock.t).getHours() * 60 + new Date(clock.t).getMinutes())}` : `Replay of today, ${clockLabel(clock.minute)}`}
        subtitle={
          airline
            ? `Showing ${airline}: its routes are highlighted and only its aircraft are shown.`
            : 'Routes from the home airport over the selected period. Select an aircraft to follow it.'
        }
        legend={<MapLegend />}
        loading={network.isFetching && !network.isLoading}
      >
        {network.isError || paths.isError ? (
          <p className="text-sm text-rose-700">{(network.error ?? paths.error).message}</p>
        ) : (
          <FlightGlobe
            airports={airports} home={home} routes={routes} aircraft={aircraft} airline={airline}
            selectedId={selectedId} onSelect={setSelectedId}
            label={`Flight globe: ${routes.length} routes from ${byCode[home]?.city ?? 'home'}, ${aircraft.length} aircraft in the air`}
          />
        )}
        {mode === 'replay' && <ReplayControls clock={clock} />}
        {unplaced.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Not on the map (no coordinates on file): {unplaced.map((u) => `${u.airport}, ${u.flights} flights`).join('; ')}.
          </p>
        )}
      </ChartCard>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <InTheAir aircraft={aircraft} airports={airports} selectedId={selectedId} onSelect={setSelectedId} live={mode === 'live'} />
        <TableCard
          title="Routes"
          subtitle={`Flights between ${byCode[home]?.city ?? 'home'} and each destination, last ${days} days. Cancelled flights are not counted.`}
          filename={`routes-${days}d.csv`}
          maxHeight="max-h-[420px]"
          empty="No routes in this period."
          columns={[
            { key: 'airport', label: 'Airport' },
            { label: 'City', value: (r) => byCode[r.airport]?.city ?? '' },
            { key: 'flights', label: 'Flights', align: 'right' },
            { key: 'departures', label: 'Departures', align: 'right' },
            { key: 'arrivals', label: 'Arrivals', align: 'right' },
            { key: 'distance_km', label: 'Distance (km)', align: 'right' },
            { label: 'Airlines', value: (r) => r.airlines.map((a) => a.airline).join(', ') },
          ]}
          rows={airline ? routes.filter((r) => r.airlines.some((a) => a.airline === airline)) : routes}
        />
      </div>

      <AirlineCards airlines={network.data?.airlines ?? []} inAir={inAir} selected={airline} onSelect={setAirline} days={days} />
    </div>
  )
}
