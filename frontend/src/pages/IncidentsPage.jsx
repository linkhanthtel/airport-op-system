import { useState } from 'react'
import { useAIStatus, useTriage } from '../api/ai'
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

/** "Suggest with AI" block inside the incident form. */
function AITriage({ values, patch }) {
  const status = useAIStatus()
  const triage = useTriage()
  if (!status.data?.enabled) return null
  const r = triage.data
  const canRun = (values.title || '').trim().length >= 3

  const run = () =>
    triage.mutate(
      { title: values.title, description: values.description },
      { onSuccess: (res) => patch({ category: res.category, priority: res.priority }) },
    )

  return (
    <div className="rounded-md border border-sky-200 bg-sky-50/60 p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-700">AI can suggest the category, priority and next steps.</p>
        <button type="button" className="btn-secondary shrink-0" disabled={!canRun || triage.isPending} onClick={run}>
          {triage.isPending ? 'Analysing…' : r ? 'Suggest again' : 'Suggest with AI'}
        </button>
      </div>
      {triage.isError && <p className="mt-2 text-sm text-rose-700">{triage.error.message}</p>}
      {r && (
        <div className="mt-3 space-y-2 border-t border-sky-200 pt-3 text-sm">
          <p><span className="font-medium">Applied:</span> {labelize(r.category)}, {r.priority} priority. {r.rationale}</p>
          <p className="text-slate-700">{r.summary}</p>
          <ol className="list-decimal space-y-0.5 pl-5">
            {r.recommended_actions.map((a, i) => <li key={i}>{a}</li>)}
          </ol>
          <button
            type="button"
            className="text-sm font-medium text-sky-700 hover:underline"
            onClick={() => patch({
              description: [values.description, 'Next steps:', ...r.recommended_actions.map((a, i) => `${i + 1}. ${a}`)]
                .filter(Boolean).join('\n'),
            })}
          >Add next steps to description</button>
          <p className="text-xs text-slate-500">AI suggestion. Review before saving.</p>
        </div>
      )}
    </div>
  )
}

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
      <PageHeader title="Incidents" subtitle="Operational issues and tasks, sorted by priority.">
        <button className="btn-primary w-full sm:w-auto" onClick={() => setEditing({})}>Report incident</button>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex gap-1 rounded-lg bg-slate-200/60 p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`rounded-md px-3 py-1.5 text-sm whitespace-nowrap ${tab === t.key ? 'bg-white font-medium shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >{t.label}</button>
            ))}
          </div>
        </div>
        <select className="input sm:w-auto" value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Priority filter">
          <option value="">All priorities</option>
          {INCIDENT_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{labelize(p.value)}</option>)}
        </select>
      </div>

      <ErrorBanner error={quick.error || remove.error} onDismiss={() => { quick.reset(); remove.reset() }} />

      <QueryState query={incidents} empty="No incidents here.">
        {(rows) => (
          <div className="space-y-3">
            {rows.map((i) => (
              <div key={i.id} className={`card border-l-4 p-4 ${BORDER[i.priority]} ${i.status === 'resolved' ? 'opacity-60' : ''}`}>
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium break-words">{i.title}</h3>
                      <Badge value={i.priority} />
                      <span className="text-xs text-slate-500">{labelize(i.category)}</span>
                    </div>
                    {i.description && <p className="mt-1 text-sm whitespace-pre-line text-slate-600">{i.description}</p>}
                    <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {i.flight && <div><dt className="inline">Flight </dt><dd className="inline font-medium text-slate-700">{i.flight.flight_number}</dd></div>}
                      {i.gate && <div><dt className="inline">Gate </dt><dd className="inline font-medium text-slate-700">{i.gate.code}</dd></div>}
                      <div><dt className="inline">Assigned </dt><dd className="inline font-medium text-slate-700">{i.assigned_staff?.full_name ?? 'nobody'}</dd></div>
                      <div><dt className="inline">Reported </dt><dd className="inline">{fmtDateTime(i.created_at)}{i.reported_by && ` by ${i.reported_by.full_name}`}</dd></div>
                    </dl>
                  </div>
                  <div className="flex items-center gap-2 border-t border-slate-100 pt-3 md:border-0 md:pt-0">
                    <StatusSelect
                      value={i.status}
                      options={INCIDENT_STATUSES}
                      disabled={quick.isPending}
                      onChange={(status) => quick.mutate({ id: i.id, data: { status } })}
                    />
                    <div className="ml-auto flex md:ml-0">
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditing(i)}>Edit</button>
                      {isAdmin && (
                        <button className="btn-danger px-2 py-1" onClick={() => confirm('Delete this incident?') && remove.mutate(i.id)}>Delete</button>
                      )}
                    </div>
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
        wide
        renderExtra={(ctx) => <AITriage {...ctx} />}
        initial={{ category: 'other', priority: 'medium', status: 'open' }}
      />
    </>
  )
}
