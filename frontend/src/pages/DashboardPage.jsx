import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { useAIStatus, useOpsBrief } from '../api/ai'
import Badge from '../components/Badge'
import { DirectionTag, FlightTime } from '../components/FlightBits'
import { PageHeader } from '../components/ui'
import { fmtTime, labelize } from '../lib/format'

function Stat({ label, value, hint, to, tone = 'text-slate-900' }) {
  return (
    <Link to={to} className="card block p-4 transition hover:border-sky-300 hover:shadow sm:p-5">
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
        </div>
        <button className="btn-primary" disabled={!enabled || brief.isPending} onClick={() => brief.mutate()}>
          {brief.isPending ? 'Generating…' : b ? 'Regenerate' : 'Generate briefing'}
        </button>
      </div>
      {status.data && !enabled && (
        <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
          AI features are off. Set ANTHROPIC_API_KEY on the server to enable them.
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
          <p className="text-xs text-slate-400">Generated at {fmtTime(b.generated_at)}. AI output: verify before acting.</p>
        </div>
      )}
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
  if (q.isError) return <p className="text-rose-600">{q.error.message}</p>
  const d = q.data
  const total = d.flights_today || 1

  return (
    <>
      <PageHeader title="Operations overview" subtitle={`Updated ${new Date(q.dataUpdatedAt).toLocaleTimeString()}`} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Flights today" value={d.flights_today} hint={`${d.flights_by_status.delayed} delayed, ${d.flights_by_status.cancelled} cancelled`} to="/flights" />
        <Stat label="Gates in use" value={`${d.gates_in_use_now}/${d.gates_available}`} hint={`${d.gates_total - d.gates_available} of ${d.gates_total} unavailable`} to="/gates" />
        <Stat label="Staff on shift" value={d.staff_on_shift_now} hint="right now" to="/staff" />
        <Stat label="Open incidents" value={d.open_incidents} hint={d.incidents_by_priority.critical ? `${d.incidents_by_priority.critical} critical` : 'none critical'} to="/incidents" tone={d.incidents_by_priority.critical ? 'text-rose-600' : 'text-slate-900'} />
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
            <Link to="/flights" className="text-sm text-sky-700 hover:underline">All flights</Link>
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
            <Link to="/incidents" className="text-sm text-sky-700 hover:underline">All incidents</Link>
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
