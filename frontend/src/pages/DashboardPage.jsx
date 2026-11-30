import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import Badge from '../components/Badge'
import { PageHeader } from '../components/ui'
import { fmtTime, labelize } from '../lib/format'

function Stat({ label, value, hint, to, tone = 'text-slate-900' }) {
  return (
    <Link to={to} className="card block p-5 transition hover:border-sky-300 hover:shadow">
      <div className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</div>
      <div className={`mt-2 text-3xl font-semibold tabular-nums ${tone}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </Link>
  )
}

const STATUS_BAR = {
  scheduled: 'bg-slate-400', delayed: 'bg-amber-500', boarding: 'bg-sky-500',
  departed: 'bg-indigo-500', arrived: 'bg-emerald-500', cancelled: 'bg-rose-500',
}

export default function DashboardPage() {
  const q = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api('/dashboard/summary'),
    refetchInterval: 30_000,
  })

  if (q.isLoading) return <p className="text-slate-500">Loading dashboard…</p>
  if (q.isError) return <p className="text-rose-600">{q.error.message}</p>
  const d = q.data
  const total = d.flights_today || 1

  return (
    <>
      <PageHeader title="Operations overview" subtitle={`Live · refreshes every 30s · updated ${new Date(q.dataUpdatedAt).toLocaleTimeString()}`} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Flights today" value={d.flights_today} hint={`${d.flights_by_status.delayed} delayed · ${d.flights_by_status.cancelled} cancelled`} to="/flights" />
        <Stat label="Gates in use" value={`${d.gates_in_use_now}/${d.gates_available}`} hint={`${d.gates_total - d.gates_available} unavailable of ${d.gates_total}`} to="/gates" />
        <Stat label="Staff on shift" value={d.staff_on_shift_now} hint="right now" to="/staff" />
        <Stat label="Open incidents" value={d.open_incidents} hint={d.incidents_by_priority.critical ? `${d.incidents_by_priority.critical} critical` : 'none critical'} to="/incidents" tone={d.incidents_by_priority.critical ? 'text-rose-600' : 'text-slate-900'} />
      </div>

      <div className="card mt-6 p-5">
        <div className="mb-3 text-sm font-medium">Today's flights by status</div>
        <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
          {Object.entries(d.flights_by_status).map(([s, n]) =>
            n ? <div key={s} className={STATUS_BAR[s]} style={{ width: `${(n / total) * 100}%` }} title={`${labelize(s)}: ${n}`} /> : null,
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
          {Object.entries(d.flights_by_status).map(([s, n]) => (
            <span key={s} className="flex items-center gap-1.5">
              <span className={`size-2.5 rounded-full ${STATUS_BAR[s]}`} /> {labelize(s)} <b className="tabular-nums">{n}</b>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <div className="card lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="font-medium">Upcoming movements</h2>
            <Link to="/flights" className="text-sm text-sky-600 hover:underline">All flights →</Link>
          </div>
          <table className="w-full">
            <tbody className="divide-y divide-slate-100">
              {d.upcoming_flights.map((f) => (
                <tr key={f.id}>
                  <td className="td font-mono tabular-nums">
                    {fmtTime(f.estimated_time || f.scheduled_time)}
                    {f.estimated_time && <span className="ml-1 text-xs text-slate-400 line-through">{fmtTime(f.scheduled_time)}</span>}
                  </td>
                  <td className="td font-medium">{f.direction === 'arrival' ? '↘' : '↗'} {f.flight_number}</td>
                  <td className="td text-slate-600">{f.direction === 'arrival' ? f.origin : f.destination}</td>
                  <td className="td font-mono">{f.gate?.code ?? '—'}</td>
                  <td className="td"><Badge value={f.status} /></td>
                </tr>
              ))}
              {!d.upcoming_flights.length && <tr><td className="td text-slate-500">No upcoming flights.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="font-medium">Open incidents</h2>
            <Link to="/incidents" className="text-sm text-sky-600 hover:underline">All →</Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {d.recent_incidents.map((i) => (
              <li key={i.id} className="px-5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium">{i.title}</span>
                  <Badge value={i.priority} />
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {labelize(i.category)} · {labelize(i.status)}
                  {i.assigned_staff && ` · ${i.assigned_staff.full_name}`}
                </div>
              </li>
            ))}
            {!d.recent_incidents.length && <li className="px-5 py-3 text-sm text-slate-500">All clear 🎉</li>}
          </ul>
        </div>
      </div>
    </>
  )
}
