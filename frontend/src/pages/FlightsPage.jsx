import { useState } from 'react'
import { useList, useResourceMutations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import { StatusSelect } from '../components/Badge'
import CrudModal from '../components/CrudModal'
import { DirectionTag, FlightTime } from '../components/FlightBits'
import { ErrorBanner, Field, Meta, PageHeader, QueryState } from '../components/ui'
import { downloadCsv } from '../components/charts/csv'
import { labelize, toDateInput } from '../lib/format'
import { FLIGHT_DIRECTIONS, FLIGHT_STATUSES } from '../lib/options'

const EMPTY_FILTERS = { day: '', direction: '', status: '', q: '' }

const FLIGHT_CSV = [
  { key: 'flight_number', label: 'Flight' }, { key: 'airline', label: 'Airline' },
  { key: 'direction', label: 'Direction' }, { key: 'origin', label: 'From' }, { key: 'destination', label: 'To' },
  { key: 'scheduled_time', label: 'Scheduled' }, { key: 'estimated_time', label: 'Estimated' },
  { key: 'gate', label: 'Gate', value: (f) => f.gate?.code ?? '' }, { key: 'status', label: 'Status' },
]

export default function FlightsPage() {
  const { isAdmin } = useAuth()
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, day: toDateInput() })
  const [editing, setEditing] = useState(null)
  const flights = useList('flights', filters)
  const gates = useList('gates')
  const { save, remove } = useResourceMutations('flights')
  const quick = useResourceMutations('flights').save

  const setFilter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }))
  const gateOptions = (gates.data ?? []).map((g) => ({
    value: g.id,
    label: `${g.code} (${g.terminal})${g.status !== 'available' ? `, ${g.status}` : ''}`,
  }))
  const setStatus = (f) => (status) => quick.mutate({ id: f.id, data: { status } })
  const del = (f) => confirm(`Delete flight ${f.flight_number}?`) && remove.mutate(f.id)

  const fields = [
    { name: 'flight_number', required: true, half: true, placeholder: 'TG305' },
    { name: 'airline', required: true, half: true },
    { name: 'direction', type: 'select', options: FLIGHT_DIRECTIONS, required: true, half: true },
    { name: 'status', type: 'select', options: FLIGHT_STATUSES, required: true, half: true },
    { name: 'origin', label: 'From', required: true, half: true },
    { name: 'destination', label: 'To', required: true, half: true },
    { name: 'scheduled_time', type: 'datetime', required: true, half: true },
    { name: 'estimated_time', type: 'datetime', half: true },
    { name: 'gate_id', label: 'Gate or stand', type: 'select', options: gateOptions, numeric: true },
  ]

  return (
    <>
      <PageHeader title="Flights" subtitle="Arrivals and departures. Gate assignments are checked for conflicts.">
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <button
            className="btn-secondary"
            disabled={!flights.data?.length}
            onClick={() => downloadCsv(`flights-${filters.day || 'all'}.csv`, FLIGHT_CSV, flights.data)}
          >Download CSV</button>
          <button className="btn-primary" onClick={() => setEditing({})}>New flight</button>
        </div>
      </PageHeader>

      <div className="card mb-4 grid grid-cols-2 gap-3 p-4 lg:flex lg:items-end">
        <Field label="Date"><input type="date" className="input" value={filters.day} onChange={setFilter('day')} /></Field>
        <Field label="Direction">
          <select className="input" value={filters.direction} onChange={setFilter('direction')}>
            <option value="">All</option>
            {FLIGHT_DIRECTIONS.map((o) => <option key={o.value} value={o.value}>{labelize(o.value)}</option>)}
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={filters.status} onChange={setFilter('status')}>
            <option value="">All</option>
            {FLIGHT_STATUSES.map((o) => <option key={o.value} value={o.value}>{labelize(o.value)}</option>)}
          </select>
        </Field>
        <Field label="Search" className="col-span-2 lg:flex-1">
          <input className="input" placeholder="Flight, airline, city" value={filters.q} onChange={setFilter('q')} />
        </Field>
        <button className="btn-ghost col-span-2 lg:col-span-1" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</button>
      </div>

      <ErrorBanner error={quick.error || remove.error} onDismiss={() => { quick.reset(); remove.reset() }} />

      <QueryState query={flights} empty="No flights match these filters.">
        {(rows) => (
          <>
            {/* Cards: phones and tablets */}
            <ul className="space-y-3 lg:hidden">
              {rows.map((f) => (
                <li key={f.id} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <DirectionTag direction={f.direction} />
                      <span className="text-base font-semibold">{f.flight_number}</span>
                    </div>
                    <StatusSelect value={f.status} options={FLIGHT_STATUSES} disabled={quick.isPending} onChange={setStatus(f)} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                    <Meta label="Time"><FlightTime flight={f} showDate={!filters.day} /></Meta>
                    <Meta label="Gate"><span className="font-mono">{f.gate?.code ?? '—'}</span></Meta>
                    <Meta label="From">{f.origin}</Meta>
                    <Meta label="To">{f.destination}</Meta>
                  </dl>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="truncate text-sm text-slate-500">{f.airline}</span>
                    <div className="flex shrink-0 gap-1">
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditing(f)}>Edit</button>
                      {isAdmin && <button className="btn-danger px-2 py-1" onClick={() => del(f)}>Delete</button>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Table: desktop */}
            <div className="card hidden overflow-x-auto lg:block">
              <table className="w-full">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="th">Time</th><th className="th">Flight</th><th className="th">Airline</th>
                    <th className="th">From</th><th className="th">To</th><th className="th">Gate</th>
                    <th className="th">Status</th><th className="th"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="td"><FlightTime flight={f} showDate={!filters.day} /></td>
                      <td className="td"><span className="flex items-center gap-2 font-medium"><DirectionTag direction={f.direction} />{f.flight_number}</span></td>
                      <td className="td text-slate-600">{f.airline}</td>
                      <td className="td text-slate-600">{f.origin}</td>
                      <td className="td text-slate-600">{f.destination}</td>
                      <td className="td font-mono">{f.gate?.code ?? <span className="text-slate-400">—</span>}</td>
                      <td className="td"><StatusSelect value={f.status} options={FLIGHT_STATUSES} disabled={quick.isPending} onChange={setStatus(f)} /></td>
                      <td className="td text-right">
                        <button className="btn-ghost px-2 py-1" onClick={() => setEditing(f)}>Edit</button>
                        {isAdmin && <button className="btn-danger px-2 py-1" onClick={() => del(f)}>Delete</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </QueryState>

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
