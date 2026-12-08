import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { change, useAnalyticsSummary, useAnalyticsToday, useConditionsNow } from '../api/analytics'
import ChartCard from '../components/charts/ChartCard'
import ColumnChart from '../components/charts/ColumnChart'
import Legend from '../components/charts/Legend'
import MeterList from '../components/charts/MeterList'
import StatTile from '../components/charts/StatTile'
import { SERIES } from '../components/charts/theme'
import { aiSourceLabel, useAIStatus, useOpsBrief } from '../api/ai'
import Badge from '../components/Badge'
import WeatherReadout from '../components/WeatherReadout'
import { DirectionTag, FlightTime } from '../components/FlightBits'
import { PageHeader } from '../components/ui'
import { fmtDateTime, fmtDay, fmtTime, hourLabel, labelize } from '../lib/format'

const LiveMiniMap = lazy(() => import('../components/map/LiveMiniMap'))

function Stat({ label, value, hint, to, tone = 'text-slate-900' }) {
  return (
    <Link to={to} className="card block p-4 transition hover:border-brand-300 hover:shadow sm:p-5">
      <div className="text-[11px] font-medium tracking-wide text-slate-500 uppercase sm:text-xs">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums sm:mt-2 sm:text-3xl ${tone}`}>{value}</div>
      {hint && <div className="mt-1 truncate text-xs text-slate-500">{hint}</div>}
    </Link>
  )
}

const STATUS_BAR = {
  scheduled: 'bg-slate-400', delayed: 'bg-amber-500', boarding: 'bg-sky-500',
  departed: 'bg-indigo-500', arrived: 'bg-emerald-500', cancelled: 'bg-rose-500',
}

function BriefList({ title, items }) {
  if (!items.length) return null
  return (
    <div>
      <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{title}</h3>
      <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
        {items.map((x, i) => <li key={i}>{x}</li>)}
      </ol>
    </div>
  )
}

function ShiftBriefing() {
  const status = useAIStatus()
  const brief = useOpsBrief()
  const enabled = status.data?.enabled
  const b = brief.data

  return (
    <div className="card mt-6 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-medium">Shift briefing</h2>
          <p className="text-sm text-slate-500">AI summary of flights, gates, staffing, incidents and open alerts.</p>
          {enabled && <p className="mt-0.5 text-xs text-slate-400">Written by {aiSourceLabel(status.data)}</p>}
        </div>
        <button className="btn-primary" disabled={!enabled || brief.isPending} onClick={() => brief.mutate()}>
          {brief.isPending ? 'Generating…' : b ? 'Regenerate' : 'Generate briefing'}
        </button>
      </div>
      {status.data && !enabled && (
        <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
          AI features are off. Set ANTHROPIC_API_KEY for Claude, or HF_TOKEN for the free Hugging Face demo model, on the server to enable them.
        </p>
      )}
      {brief.isError && <p className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{brief.error.message}</p>}
      {b && (
        <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          <div>
            <p className="font-medium">{b.headline}</p>
            <p className="mt-1 text-sm text-slate-700">{b.situation}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <BriefList title="Risks" items={b.risks} />
            <BriefList title="Recommended actions" items={b.recommended_actions} />
          </div>
          <p className="text-xs text-slate-400">Generated at {fmtTime(b.generated_at)}. AI output: verify before acting.{status.data?.demo && ' Demo model: answers are less reliable than Claude.'}</p>
        </div>
      )}
    </div>
  )
}

const MOVEMENT_SERIES = [
  { key: 'arrivals', label: 'Arrivals', color: SERIES[0] },
  { key: 'departures', label: 'Departures', color: SERIES[1] },
]

/** Last-7-day performance with trend and change vs the 7 days before. */
function PerformanceRow() {
  const q = useAnalyticsSummary(7)
  if (!q.data) return null
  const { kpis: k, previous: p, daily } = q.data
  const labels = daily.map((d) => fmtDay(d.date))
  const period = 'previous 7 days'
  return (
    <div className="mt-6">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">Last 7 days</h2>
        <Link to="/analytics" className="text-sm text-brand-700 hover:underline">Open analytics</Link>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatTile
          label="On-time rate" value={k.on_time_pct === null ? '—' : `${k.on_time_pct}%`} to="/analytics"
          delta={{ change: change(k.on_time_pct, p.on_time_pct), unit: ' pts', goodWhen: 'up', period }}
          trend={{ values: daily.map((d) => d.on_time_pct), labels, format: (v) => `${v}%` }}
        />
        <StatTile
          label="Average delay" value={k.avg_delay_min === null ? '—' : `${k.avg_delay_min} min`} to="/analytics"
          delta={{ change: change(k.avg_delay_min, p.avg_delay_min), unit: ' min', goodWhen: 'down', period }}
          trend={{ values: daily.map((d) => d.avg_delay_min), labels, format: (v) => `${v} min` }}
        />
        <StatTile
          label="Flights" value={k.flights} to="/analytics"
          delta={{ change: k.flights - p.flights, period, digits: 0 }}
          trend={{ values: daily.map((d) => d.flights), labels, format: (v) => `${v} flights` }}
        />
        <StatTile
          label="Time to resolve incidents" value={k.avg_resolution_hours === null ? '—' : `${k.avg_resolution_hours} h`} to="/incidents"
          delta={{ change: change(k.avg_resolution_hours, p.avg_resolution_hours), unit: ' h', goodWhen: 'down', period }}
          trend={{ values: daily.map((d) => d.incidents_opened), labels, format: (v) => `${v} reported` }}
        />
      </div>
    </div>
  )
}

const CHECKPOINTS = [['check_in', 'Check-in'], ['security', 'Security'], ['immigration', 'Immigration']]

/** Weather, runway in use and checkpoint queues, from the latest readings. */
function ConditionsNow() {
  const q = useConditionsNow()
  if (!q.data) return null
  const { weather, runway_in_use: runway, queues } = q.data
  const rows = CHECKPOINTS.filter(([key]) => queues[key]).map(([key, label]) => {
    const r = queues[key]
    return {
      label, pct: (r.wait_minutes / r.target) * 100, display: `${r.wait_minutes} min`,
      detail: `Target ${r.target} min, measured ${fmtTime(r.measured_at)}`,
    }
  })
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-5">
      <section className="card min-w-0 p-4 sm:p-5 xl:col-span-3">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-medium">Conditions now</h2>
          {weather && <span className="text-sm text-slate-500">Observed {fmtDateTime(weather.observed_at)}</span>}
        </div>
        <WeatherReadout w={weather} runway={runway} className="sm:grid-cols-4" />
        <Link to="/analytics?tab=airside" className="mt-4 inline-block text-sm text-brand-700 hover:underline">Airside analytics</Link>
      </section>
      <section className="card min-w-0 p-4 sm:p-5 xl:col-span-2">
        <h2 className="mb-3 font-medium">Queue waits</h2>
        {rows.length
          ? <MeterList rows={rows} warnAt={80} criticalAt={100} levelText={{ warning: 'Near target', critical: 'Over target' }} className="" />
          : <p className="text-sm text-slate-500">No queue readings recorded.</p>}
        <Link to="/analytics?tab=terminal" className="mt-4 inline-block text-sm text-brand-700 hover:underline">Terminal analytics</Link>
      </section>
    </div>
  )
}

/** Today's movements by hour and gate utilisation. */
function TodayCharts() {
  const q = useAnalyticsToday()
  if (!q.data) return null
  const t = q.data
  const nowHour = new Date().getHours()
  const busiest = [...t.gate_utilisation].filter((g) => g.status === 'available').sort((a, b) => b.utilisation_pct - a.utilisation_pct).slice(0, 6)
  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-5">
      <ChartCard
        className="xl:col-span-3"
        title="Movements by hour, today"
        subtitle={`Arrivals and departures by expected time. Current hour: ${hourLabel(nowHour)}.`}
        legend={<Legend items={MOVEMENT_SERIES} />}
        table={{
          filename: `movements-${t.date}.csv`,
          columns: [
            { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) },
            { key: 'arrivals', label: 'Arrivals', align: 'right' }, { key: 'departures', label: 'Departures', align: 'right' },
          ],
          rows: t.movements_by_hour,
        }}
      >
        <ColumnChart
          data={t.movements_by_hour} series={MOVEMENT_SERIES} stacked height={180} highlight={nowHour}
          xLabel={(d) => String(d.hour).padStart(2, '0')} tooltipTitle={(d) => hourLabel(d.hour)}
          ariaLabel="Arrivals and departures by hour today"
        />
      </ChartCard>
      <ChartCard
        className="xl:col-span-2"
        title="Busiest gates, today"
        subtitle="Share of the day each gate is occupied."
        table={{
          filename: `gate-utilisation-${t.date}.csv`,
          columns: [
            { key: 'gate', label: 'Gate' }, { key: 'flights', label: 'Flights', align: 'right' },
            { key: 'occupied_minutes', label: 'Occupied (min)', align: 'right' }, { key: 'utilisation_pct', label: 'Utilisation %', align: 'right' },
          ],
          rows: t.gate_utilisation,
        }}
      >
        <MeterList rows={busiest.map((g) => ({
          label: `Gate ${g.gate}`, pct: g.utilisation_pct, detail: `${g.flights} flights, ${Math.round(g.occupied_minutes / 60 * 10) / 10} h occupied`,
        }))} />
        <Link to="/gates" className="mt-4 inline-block text-sm text-brand-700 hover:underline">All gates</Link>
      </ChartCard>
    </div>
  )
}

export default function DashboardPage() {
  const q = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api('/dashboard/summary'),
    refetchInterval: 60_000, // live updates arrive over the WebSocket; this is a safety net
  })

  if (q.isLoading) return <p className="text-slate-500">Loading dashboard…</p>
  if (q.isError) return <p className="text-rose-700">{q.error.message}</p>
  const d = q.data
  const total = d.flights_today || 1

  return (
    <>
      <PageHeader title="Operations overview" subtitle={`Updated ${new Date(q.dataUpdatedAt).toLocaleTimeString()}`} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Flights today" value={d.flights_today} hint={`${d.flights_by_status.delayed} delayed, ${d.flights_by_status.cancelled} cancelled`} to="/flights" />
        <Stat label="Gates in use" value={`${d.gates_in_use_now}/${d.gates_available}`} hint={`${d.gates_total - d.gates_available} of ${d.gates_total} unavailable`} to="/gates" />
        <Stat label="Staff on shift" value={d.staff_on_shift_now} hint="right now" to="/staff" />
        <Stat label="Open incidents" value={d.open_incidents} hint={d.incidents_by_priority.critical ? `${d.incidents_by_priority.critical} critical` : 'none critical'} to="/incidents" tone={d.incidents_by_priority.critical ? 'text-rose-700' : 'text-slate-900'} />
      </div>

      <ConditionsNow />

      <PerformanceRow />

      <TodayCharts />
      <div className="mt-6">
        <Suspense fallback={<div className="card h-80 animate-pulse" />}>
          <LiveMiniMap />
        </Suspense>
      </div>

      <div className="card mt-6 p-4 sm:p-5">
        <div className="mb-3 text-sm font-medium">Today's flights by status</div>
        <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
          {Object.entries(d.flights_by_status).map(([s, n]) =>
            n ? <div key={s} className={STATUS_BAR[s]} style={{ width: `${(n / total) * 100}%` }} title={`${labelize(s)}: ${n}`} /> : null,
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600 sm:flex sm:flex-wrap">
          {Object.entries(d.flights_by_status).map(([s, n]) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-sm ${STATUS_BAR[s]}`} /> {labelize(s)} <b className="tabular-nums">{n}</b>
            </span>
          ))}
        </div>
      </div>

      <ShiftBriefing />

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <div className="card min-w-0 xl:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
            <h2 className="font-medium">Upcoming movements</h2>
            <Link to="/flights" className="text-sm text-brand-700 hover:underline">All flights</Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {d.upcoming_flights.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5">
                <span className="w-24 shrink-0"><FlightTime flight={f} /></span>
                <DirectionTag direction={f.direction} />
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{f.flight_number}</span>
                  <span className="block truncate text-slate-500 sm:ml-2 sm:inline">{f.direction === 'arrival' ? `from ${f.origin}` : `to ${f.destination}`}</span>
                </div>
                <span className="hidden w-10 font-mono sm:block">{f.gate?.code ?? '—'}</span>
                <Badge value={f.status} />
              </li>
            ))}
            {!d.upcoming_flights.length && <li className="px-5 py-3 text-sm text-slate-500">No upcoming flights.</li>}
          </ul>
        </div>

        <div className="card min-w-0 xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
            <h2 className="font-medium">Open incidents</h2>
            <Link to="/incidents" className="text-sm text-brand-700 hover:underline">All incidents</Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {d.recent_incidents.map((i) => (
              <li key={i.id} className="px-4 py-3 sm:px-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium">{i.title}</span>
                  <Badge value={i.priority} />
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {labelize(i.category)}, {labelize(i.status).toLowerCase()}
                  {i.assigned_staff && `, ${i.assigned_staff.full_name}`}
                </div>
              </li>
            ))}
            {!d.recent_incidents.length && <li className="px-5 py-3 text-sm text-slate-500">No open incidents.</li>}
          </ul>
        </div>
      </div>
    </>
  )
}
