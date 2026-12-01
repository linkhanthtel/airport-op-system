import { useMemo, useState } from 'react'
import { useList, useResourceMutations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import Badge, { StatusSelect } from '../components/Badge'
import CrudModal from '../components/CrudModal'
import { ErrorBanner, PageHeader, QueryState } from '../components/ui'
import { DirectionTag } from '../components/FlightBits'
import { useAnalyticsToday } from '../api/analytics'
import ChartCard from '../components/charts/ChartCard'
import MeterList from '../components/charts/MeterList'
import { fmtTime, labelize, toDateInput } from '../lib/format'
import { GATE_STATUSES, GATE_TYPES } from '../lib/options'

const FIELDS = [
  { name: 'code', required: true, half: true, placeholder: 'A1' },
  { name: 'terminal', required: true, half: true, placeholder: 'T1' },
  { name: 'gate_type', label: 'Type', type: 'select', options: GATE_TYPES, required: true, half: true },
  { name: 'status', type: 'select', options: GATE_STATUSES, required: true, half: true },
]

const ACTIVE = ['scheduled', 'delayed', 'boarding']

function GateUtilisation() {
  const q = useAnalyticsToday()
  if (!q.data) return null
  const rows = q.data.gate_utilisation
  const inUse = rows.filter((g) => g.status === 'available')
  const avg = inUse.length ? inUse.reduce((a, g) => a + g.utilisation_pct, 0) / inUse.length : 0
  return (
    <ChartCard
      className="mb-6"
      title="Gate utilisation, today"
      subtitle={`Share of the day each gate is held by a flight. Average across open gates: ${avg.toFixed(1)}%.`}
      table={{
        filename: `gate-utilisation-${q.data.date}.csv`,
        columns: [
          { key: 'gate', label: 'Gate' }, { key: 'terminal', label: 'Terminal' }, { key: 'status', label: 'Status' },
          { key: 'flights', label: 'Flights', align: 'right' }, { key: 'occupied_minutes', label: 'Occupied (min)', align: 'right' },
          { key: 'utilisation_pct', label: 'Utilisation %', align: 'right' },
        ],
        rows,
      }}
    >
      <MeterList rows={rows.map((g) => ({
        label: `${g.gate}, ${g.terminal}`,
        pct: g.utilisation_pct,
        disabledText: g.status !== 'available' ? labelize(g.status) : undefined,
        detail: g.status === 'available' ? `${g.flights} flights, ${(g.occupied_minutes / 60).toFixed(1)} h occupied` : 'Not in service',
      }))} />
    </ChartCard>
  )
}

export default function GatesPage() {
  const { isAdmin } = useAuth()
  const [editing, setEditing] = useState(null)
  const gates = useList('gates')
  const flights = useList('flights', { day: toDateInput() })
  const { save, remove } = useResourceMutations('gates')
  const quick = useResourceMutations('gates').save

  // Today's still-active flights grouped by gate
  const byGate = useMemo(() => {
    const map = {}
    for (const f of flights.data ?? []) {
      if (f.gate_id && ACTIVE.includes(f.status)) (map[f.gate_id] ??= []).push(f)
    }
    return map
  }, [flights.data])

  return (
    <>
      <PageHeader title="Gates & stands" subtitle="Status and today's remaining assignments per gate.">
        <button className="btn-primary w-full sm:w-auto" onClick={() => setEditing({})}>New gate</button>
      </PageHeader>
      <ErrorBanner error={quick.error || remove.error} onDismiss={() => { quick.reset(); remove.reset() }} />
      <GateUtilisation />

      <QueryState query={gates} empty="No gates yet — add your first gate.">
        {(rows) => {
          const terminals = [...new Set(rows.map((g) => g.terminal))]
          return terminals.map((t) => (
            <section key={t} className="mb-8">
              <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">{/^T\d/.test(t) ? `Terminal ${t}` : t}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-4">
                {rows.filter((g) => g.terminal === t).map((g) => {
                  const assigned = byGate[g.id] ?? []
                  return (
                    <div key={g.id} className={`card p-4 ${g.status !== 'available' ? 'opacity-75' : ''}`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-mono text-2xl font-semibold">{g.code}</div>
                          <div className="text-xs text-slate-500 capitalize">{g.gate_type}</div>
                        </div>
                        <Badge value={g.status} />
                      </div>
                      <div className="mt-3 min-h-14 space-y-1 text-sm">
                        {assigned.length ? (
                          assigned.slice(0, 3).map((f) => (
                            <div key={f.id} className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-2"><DirectionTag direction={f.direction} />{f.flight_number}</span>
                              <span className="font-mono text-slate-500">{fmtTime(f.estimated_time || f.scheduled_time)}</span>
                            </div>
                          ))
                        ) : (
                          <div className="text-slate-400">No more flights today</div>
                        )}
                        {assigned.length > 3 && <div className="text-xs text-slate-400">+{assigned.length - 3} more</div>}
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                        <StatusSelect
                          value={g.status}
                          options={GATE_STATUSES}
                          disabled={quick.isPending}
                          onChange={(status) => quick.mutate({ id: g.id, data: { status } })}
                        />
                        <div>
                          <button className="btn-ghost px-2 py-1" onClick={() => setEditing(g)}>Edit</button>
                          {isAdmin && (
                            <button className="btn-danger px-2 py-1" onClick={() => confirm(`Delete gate ${g.code}?`) && remove.mutate(g.id)}>Delete</button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          ))
        }}
      </QueryState>

      <CrudModal
        entityName="gate"
        editing={editing}
        onClose={() => { setEditing(null); save.reset() }}
        fields={FIELDS}
        save={save}
        initial={{ gate_type: 'gate', status: 'available' }}
      />
    </>
  )
}
