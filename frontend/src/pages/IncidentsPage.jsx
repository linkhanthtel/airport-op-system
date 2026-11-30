import { useState } from 'react'
import { useList, useResourceMutations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import Badge, { StatusSelect } from '../components/Badge'
import CrudModal from '../components/CrudModal'
import { ErrorBanner, PageHeader, QueryState } from '../components/ui'
import { fmtDateTime, labelize, toDateInput } from '../lib/format'
import { INCIDENT_CATEGORIES, INCIDENT_PRIORITIES, INCIDENT_STATUSES } from '../lib/options'

const TABS = [
  { key: 'active', label: 'Active', params: { open_only: true } },
  { key: 'open', label: 'Open', params: { status: 'open' } },
  { key: 'in_progress', label: 'In progress', params: { status: 'in_progress' } },
  { key: 'resolved', label: 'Resolved', params: { status: 'resolved' } },
  { key: 'all', label: 'All', params: {} },
]

const BORDER = { critical: 'border-l-rose-600', high: 'border-l-orange-500', medium: 'border-l-amber-400', low: 'border-l-slate-300' }

export default function IncidentsPage() {
  const { isAdmin } = useAuth()
  const [tab, setTab] = useState('active')
  const [priority, setPriority] = useState('')
  const [editing, setEditing] = useState(null)

  const incidents = useList('incidents', { ...TABS.find((t) => t.key === tab).params, priority })
  const flights = useList('flights', { day: toDateInput() })
  const gates = useList('gates')
  const staff = useList('staff', { active: true })
  const { save, remove } = useResourceMutations('incidents')
  const quick = useResourceMutations('incidents').save

  const fields = [
    { name: 'title', required: true },
    { name: 'description', type: 'textarea' },
    { name: 'category', type: 'select', options: INCIDENT_CATEGORIES, required: true, half: true },
    { name: 'priority', type: 'select', options: INCIDENT_PRIORITIES, required: true, half: true },
    { name: 'status', type: 'select', options: INCIDENT_STATUSES, required: true, half: true },
    {
      name: 'assigned_staff_id', label: 'Assigned to', type: 'select', numeric: true, half: true,
      options: (staff.data ?? []).map((s) => ({ value: s.id, label: s.full_name })),
    },
    {
      name: 'flight_id', label: 'Related flight', type: 'select', numeric: true, half: true,
      options: (flights.data ?? []).map((f) => ({ value: f.id, label: f.flight_number })),
    },
    {
      name: 'gate_id', label: 'Related gate', type: 'select', numeric: true, half: true,
      options: (gates.data ?? []).map((g) => ({ value: g.id, label: g.code })),
    },
  ]

  return (
    <>
      <PageHeader title="Incidents & tasks" subtitle="Operational issues sorted by priority.">
        <button className="btn-primary" onClick={() => setEditing({})}>+ Report incident</button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg bg-slate-200/60 p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-md px-3 py-1.5 text-sm ${tab === t.key ? 'bg-white font-medium shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >{t.label}</button>
          ))}
        </div>
        <select className="input w-auto" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All priorities</option>
          {INCIDENT_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{labelize(p.value)}</option>)}
        </select>
      </div>

      <ErrorBanner error={quick.error || remove.error} onDismiss={() => { quick.reset(); remove.reset() }} />

      <QueryState query={incidents} empty="No incidents here. 🎉">
        {(rows) => (
          <div className="space-y-3">
            {rows.map((i) => (
              <div key={i.id} className={`card border-l-4 p-4 ${BORDER[i.priority]} ${i.status === 'resolved' ? 'opacity-60' : ''}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium">{i.title}</h3>
                      <Badge value={i.priority} />
                      <span className="text-xs text-slate-500">{labelize(i.category)}</span>
                    </div>
                    {i.description && <p className="mt-1 text-sm text-slate-600">{i.description}</p>}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {i.flight && <span>✈ {i.flight.flight_number}</span>}
                      {i.gate && <span>⛩ Gate {i.gate.code}</span>}
                      <span>👤 {i.assigned_staff?.full_name ?? 'Unassigned'}</span>
                      <span>Reported {fmtDateTime(i.created_at)}{i.reported_by && ` by ${i.reported_by.full_name}`}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusSelect
                      value={i.status}
                      options={INCIDENT_STATUSES}
                      disabled={quick.isPending}
                      onChange={(status) => quick.mutate({ id: i.id, data: { status } })}
                    />
                    <button className="btn-ghost px-2 py-1" onClick={() => setEditing(i)}>Edit</button>
                    {isAdmin && (
                      <button className="btn-danger px-2 py-1" onClick={() => confirm('Delete this incident?') && remove.mutate(i.id)}>✕</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </QueryState>

      <CrudModal
        entityName="incident"
        editing={editing}
        onClose={() => { setEditing(null); save.reset() }}
        fields={fields}
        save={save}
        initial={{ category: 'other', priority: 'medium', status: 'open' }}
      />
    </>
  )
}
