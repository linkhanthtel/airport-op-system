import { useMemo, useState } from 'react'
import { useList, useResourceMutations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import CrudModal from '../components/CrudModal'
import { ErrorBanner, PageHeader, QueryState } from '../components/ui'
import { fmtTime, labelize, parse, toDateInput } from '../lib/format'
import { STAFF_ROLES } from '../lib/options'

const STAFF_FIELDS = [
  { name: 'employee_id', label: 'Employee ID', required: true, half: true },
  { name: 'full_name', label: 'Full name', required: true, half: true },
  { name: 'role', type: 'select', options: STAFF_ROLES, required: true, half: true },
  { name: 'phone', half: true },
  { name: 'is_active', label: 'Active', type: 'checkbox' },
]

const ROLE_COLORS = {
  ground_crew: 'bg-sky-500', check_in: 'bg-violet-500', security: 'bg-rose-500',
  maintenance: 'bg-amber-500', operations: 'bg-emerald-500',
}

function ShiftTimeline({ day, shifts, staff, onEdit }) {
  const dayStart = parse(`${day}T00:00:00`).getTime()
  const DAY = 24 * 3600e3
  const now = Date.now()
  const nowPct = ((now - dayStart) / DAY) * 100
  const rows = staff.filter((s) => shifts.some((sh) => sh.staff_id === s.id))

  if (!rows.length) return <p className="p-6 text-sm text-slate-500">No shifts on this day.</p>

  return (
    <div className="p-4">
      <div className="relative ml-40 h-4 text-[10px] text-slate-400">
        {Array.from({ length: 13 }, (_, i) => (
          <span key={i} className="absolute -translate-x-1/2" style={{ left: `${(i / 12) * 100}%` }}>
            {String(i * 2).padStart(2, '0')}:00
          </span>
        ))}
      </div>
      {rows.map((s) => (
        <div key={s.id} className="flex items-center border-t border-slate-100 py-1.5">
          <div className="w-40 shrink-0 truncate pr-3 text-sm">
            {s.full_name}
            <div className="text-xs text-slate-400">{labelize(s.role)}</div>
          </div>
          <div className="relative h-7 flex-1 rounded bg-slate-50">
            {nowPct >= 0 && nowPct <= 100 && (
              <div className="absolute inset-y-0 z-10 w-px bg-rose-500" style={{ left: `${nowPct}%` }} />
            )}
            {shifts.filter((sh) => sh.staff_id === s.id).map((sh) => {
              const start = Math.max(parse(sh.start_time).getTime(), dayStart)
              const end = Math.min(parse(sh.end_time).getTime(), dayStart + DAY)
              return (
                <button
                  key={sh.id}
                  onClick={() => onEdit(sh)}
                  title={`${fmtTime(sh.start_time)}–${fmtTime(sh.end_time)}${sh.flight ? ` · ${sh.flight.flight_number}` : ''}${sh.notes ? ` · ${sh.notes}` : ''}`}
                  className={`absolute inset-y-0.5 overflow-hidden rounded px-1.5 text-left text-[11px] leading-6 whitespace-nowrap text-white hover:ring-2 hover:ring-slate-400 ${ROLE_COLORS[s.role]}`}
                  style={{ left: `${((start - dayStart) / DAY) * 100}%`, width: `${((end - start) / DAY) * 100}%` }}
                >
                  {fmtTime(sh.start_time)}–{fmtTime(sh.end_time)} {sh.flight?.flight_number}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function StaffPage() {
  const { isAdmin } = useAuth()
  const [day, setDay] = useState(toDateInput())
  const [q, setQ] = useState('')
  const [editingStaff, setEditingStaff] = useState(null)
  const [editingShift, setEditingShift] = useState(null)

  const range = useMemo(() => {
    const start = parse(`${day}T00:00:00`)
    const end = new Date(start.getTime() + 24 * 3600e3)
    return { start: `${day}T00:00:00`, end: `${toDateInput(end)}T00:00:00` }
  }, [day])

  const staff = useList('staff', { q })
  const allStaff = useList('staff')
  const shifts = useList('shifts', range)
  const flights = useList('flights', { day })
  const staffMut = useResourceMutations('staff')
  const shiftMut = useResourceMutations('shifts')

  const onShiftNow = useMemo(() => {
    const now = Date.now()
    return new Set(
      (shifts.data ?? [])
        .filter((s) => parse(s.start_time) <= now && parse(s.end_time) > now)
        .map((s) => s.staff_id),
    )
  }, [shifts.data])

  const shiftFields = [
    {
      name: 'staff_id', label: 'Staff member', type: 'select', required: true, numeric: true,
      options: (allStaff.data ?? []).filter((s) => s.is_active).map((s) => ({ value: s.id, label: `${s.full_name} (${labelize(s.role)})` })),
    },
    { name: 'start_time', type: 'datetime', required: true, half: true },
    { name: 'end_time', type: 'datetime', required: true, half: true },
    {
      name: 'flight_id', label: 'Assigned flight', type: 'select', numeric: true,
      options: (flights.data ?? []).map((f) => ({ value: f.id, label: `${f.flight_number} · ${fmtTime(f.scheduled_time)}` })),
    },
    { name: 'notes', type: 'textarea' },
  ]

  return (
    <>
      <PageHeader title="Staff & shifts" subtitle="Rosters and assignments. Overlapping shifts are rejected.">
        <button className="btn-secondary" onClick={() => setEditingStaff({})}>+ Staff member</button>
        <button className="btn-primary" onClick={() => setEditingShift({})}>+ Shift</button>
      </PageHeader>

      <ErrorBanner error={staffMut.remove.error || shiftMut.remove.error} onDismiss={() => { staffMut.remove.reset(); shiftMut.remove.reset() }} />

      <div className="card mb-6">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="font-medium">Shift timeline</h2>
          <input type="date" className="input w-auto" value={day} onChange={(e) => setDay(e.target.value)} />
        </div>
        <QueryState query={shifts}>
          {(rows) => <ShiftTimeline day={day} shifts={rows} staff={allStaff.data ?? []} onEdit={setEditingShift} />}
        </QueryState>
      </div>

      <div className="card overflow-x-auto">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="font-medium">Staff directory</h2>
          <input className="input w-64" placeholder="Search name or ID…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <QueryState query={staff} empty="No staff found.">
          {(rows) => (
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr><th className="th">ID</th><th className="th">Name</th><th className="th">Role</th><th className="th">Phone</th><th className="th">Status</th><th className="th" /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="td font-mono text-slate-500">{s.employee_id}</td>
                    <td className="td font-medium">{s.full_name}</td>
                    <td className="td">
                      <span className="inline-flex items-center gap-1.5"><span className={`size-2 rounded-full ${ROLE_COLORS[s.role]}`} />{labelize(s.role)}</span>
                    </td>
                    <td className="td text-slate-600">{s.phone || '—'}</td>
                    <td className="td">
                      {!s.is_active ? <span className="text-slate-400">Inactive</span>
                        : onShiftNow.has(s.id) ? <span className="font-medium text-emerald-600">● On shift</span>
                        : <span className="text-slate-500">Off duty</span>}
                    </td>
                    <td className="td text-right">
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditingShift({ staff_id: s.id })}>+ Shift</button>
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditingStaff(s)}>Edit</button>
                      {isAdmin && (
                        <button className="btn-danger px-2 py-1" onClick={() => confirm(`Delete ${s.full_name} and all their shifts?`) && staffMut.remove.mutate(s.id)}>Delete</button>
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
        entityName="staff member"
        editing={editingStaff}
        onClose={() => { setEditingStaff(null); staffMut.save.reset() }}
        fields={STAFF_FIELDS}
        save={staffMut.save}
        initial={{ role: 'ground_crew', is_active: true }}
      />
      <CrudModal
        entityName="shift"
        editing={editingShift}
        onClose={() => { setEditingShift(null); shiftMut.save.reset() }}
        fields={shiftFields}
        save={shiftMut.save}
        remove={shiftMut.remove}
        initial={{
          staff_id: editingShift?.staff_id,
          start_time: parse(`${day}T06:00:00`),
          end_time: parse(`${day}T14:00:00`),
        }}
      />
    </>
  )
}
