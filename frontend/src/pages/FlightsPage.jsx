import { useState } from 'react'
import { useList, useResourceMutations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import Badge, { StatusSelect } from '../components/Badge'
import CrudModal from '../components/CrudModal'
import { ErrorBanner, PageHeader, QueryState } from '../components/ui'
import { fmtTime, labelize, toDateInput } from '../lib/format'
import { FLIGHT_DIRECTIONS, FLIGHT_STATUSES } from '../lib/options'

export default function FlightsPage() {
  const { isAdmin } = useAuth()
  const [filters, setFilters] = useState({ day: toDateInput(), direction: '', status: '', q: '' })
  const [editing, setEditing] = useState(null)
  const flights = useList('flights', filters)
  const gates = useList('gates')
  const { save, remove } = useResourceMutations('flights')
  const quick = useResourceMutations('flights').save

  const setFilter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }))
  const gateOptions = (gates.data ?? []).map((g) => ({
    value: g.id,
    label: `${g.code} (${g.terminal})${g.status !== 'available' ? ` — ${g.status}` : ''}`,
  }))

  const fields = [
    { name: 'flight_number', required: true, half: true, placeholder: 'TG305' },
    { name: 'airline', required: true, half: true },
    { name: 'direction', type: 'select', options: FLIGHT_DIRECTIONS, required: true, half: true },
    { name: 'status', type: 'select', options: FLIGHT_STATUSES, required: true, half: true },
    { name: 'origin', required: true, half: true },
    { name: 'destination', required: true, half: true },
    { name: 'scheduled_time', type: 'datetime', required: true, half: true },
    { name: 'estimated_time', type: 'datetime', half: true },
    { name: 'gate_id', label: 'Gate / stand', type: 'select', options: gateOptions, numeric: true },
  ]

  return (
    <>
      <PageHeader title="Flights" subtitle="Arrivals and departures. Gate assignments are checked for conflicts.">
        <button className="btn-primary" onClick={() => setEditing({})}>+ New flight</button>
      </PageHeader>

      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="mb-1 block text-xs text-slate-500">Date</label>
          <input type="date" className="input" value={filters.day} onChange={setFilter('day')} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-500">Direction</label>
          <select className="input" value={filters.direction} onChange={setFilter('direction')}>
            <option value="">All</option>
            {FLIGHT_DIRECTIONS.map((o) => <option key={o.value} value={o.value}>{labelize(o.value)}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-500">Status</label>
          <select className="input" value={filters.status} onChange={setFilter('status')}>
            <option value="">All</option>
            {FLIGHT_STATUSES.map((o) => <option key={o.value} value={o.value}>{labelize(o.value)}</option>)}
          </select>
        </div>
        <div className="min-w-48 flex-1">
          <label className="mb-1 block text-xs text-slate-500">Search</label>
          <input className="input" placeholder="Flight, airline, city…" value={filters.q} onChange={setFilter('q')} />
        </div>
        <button className="btn-ghost" onClick={() => setFilters({ day: '', direction: '', status: '', q: '' })}>Clear</button>
      </div>

      <ErrorBanner error={quick.error || remove.error} onDismiss={() => { quick.reset(); remove.reset() }} />

      <div className="card overflow-x-auto">
        <QueryState query={flights} empty="No flights match these filters.">
          {(rows) => (
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="th">Time</th><th className="th">Flight</th><th className="th">Airline</th>
                  <th className="th">Route</th><th className="th">Gate</th><th className="th">Status</th><th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="td font-mono tabular-nums">
                      {fmtTime(f.estimated_time || f.scheduled_time)}
                      {f.estimated_time && <span className="ml-1 text-xs text-slate-400 line-through">{fmtTime(f.scheduled_time)}</span>}
                      {!filters.day && <div className="text-xs text-slate-400">{f.scheduled_time.slice(0, 10)}</div>}
                    </td>
                    <td className="td font-medium">
                      <span title={f.direction} className={f.direction === 'arrival' ? 'text-emerald-600' : 'text-sky-600'}>
                        {f.direction === 'arrival' ? '↘' : '↗'}
                      </span>{' '}
                      {f.flight_number}
                    </td>
                    <td className="td text-slate-600">{f.airline}</td>
                    <td className="td text-slate-600">{f.origin} → {f.destination}</td>
                    <td className="td font-mono">{f.gate?.code ?? <span className="text-slate-400">—</span>}</td>
                    <td className="td">
                      <StatusSelect
                          value={f.status}
                          options={FLIGHT_STATUSES}
                          disabled={quick.isPending}
                        onChange={(status) => quick.mutate({ id: f.id, data: { status } })}
                      />
                    </td>
                    <td className="td text-right">
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditing(f)}>Edit</button>
                      {isAdmin && (
                        <button
                          className="btn-danger px-2 py-1"
                          onClick={() => confirm(`Delete flight ${f.flight_number}?`) && remove.mutate(f.id)}
                        >Delete</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </QueryState>
      </div>

      <CrudModal
        entityName="flight"
        editing={editing}
        onClose={() => { setEditing(null); save.reset() }}
        fields={fields}
        save={save}
        initial={{ direction: 'departure', status: 'scheduled', scheduled_time: new Date(Date.now() + 3600e3) }}
      />
    </>
  )
}
