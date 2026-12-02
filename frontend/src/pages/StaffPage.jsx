import { useEffect, useMemo, useRef, useState } from 'react'
import { useList, useResourceMutations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import CrudModal from '../components/CrudModal'
import { useAnalyticsToday } from '../api/analytics'
import ChartCard from '../components/charts/ChartCard'
import Heatmap from '../components/charts/Heatmap'
import { ErrorBanner, Meta, PageHeader, QueryState } from '../components/ui'
import { fmtTime, hourLabel, labelize, parse, toDateInput } from '../lib/format'
import { STAFF_ROLES } from '../lib/options'

const STAFF_FIELDS = [
  { name: 'employee_id', label: 'Employee ID', required: true, half: true },
  { name: 'full_name', label: 'Full name', required: true, half: true },
  { name: 'role', type: 'select', options: STAFF_ROLES, required: true, half: true },
  { name: 'phone', type: 'tel', half: true },
  { name: 'is_active', label: 'Active', type: 'checkbox' },
]

const ROLE_COLORS = {
  ground_crew: 'bg-sky-500', check_in: 'bg-violet-500', security: 'bg-rose-500',
  maintenance: 'bg-amber-500', operations: 'bg-emerald-500',
}

function DutyStatus({ member, onShift }) {
  if (!member.is_active) return <span className="text-slate-400">Inactive</span>
  return onShift ? <span className="font-medium text-emerald-700">On shift</span> : <span className="text-slate-500">Off duty</span>
}

function ShiftTimeline({ day, shifts, staff, onEdit }) {
  const dayStart = parse(`${day}T00:00:00`).getTime()
  const DAY = 24 * 3600e3
  const nowPct = ((Date.now() - dayStart) / DAY) * 100
  const rows = staff.filter((s) => shifts.some((sh) => sh.staff_id === s.id))
  const scroller = useRef(null)

  // On narrow screens, open the timeline at "now" (or the first shift) instead of midnight.
  useEffect(() => {
    const el = scroller.current
    if (!el || el.scrollWidth <= el.clientWidth) return
    const firstStart = shifts.length ? Math.min(...shifts.map((sh) => parse(sh.start_time).getTime())) : dayStart
    const focusPct = nowPct >= 0 && nowPct <= 100 ? nowPct : ((Math.max(firstStart, dayStart) - dayStart) / DAY) * 100
    const NAME_COL = 144 + 16
    const track = el.scrollWidth - NAME_COL - 16
    el.scrollLeft = Math.max(0, (focusPct / 100) * track - (el.clientWidth - NAME_COL) / 3)
  }, [day, shifts.length, rows.length]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!rows.length) return <p className="p-6 text-sm text-slate-500">No shifts on this day.</p>

  return (
    // Scrolls sideways on narrow screens; the name column stays pinned.
    <div ref={scroller} className="overflow-x-auto">
      <div className="min-w-[760px] p-4">
        <div className="flex">
          <div className="sticky left-0 z-20 w-36 shrink-0 bg-surface" />
          <div className="relative h-4 flex-1 text-[10px] text-slate-400">
            {Array.from({ length: 13 }, (_, i) => (
              <span
                key={i}
                className={`absolute ${i === 0 ? '' : i === 12 ? '-translate-x-full' : '-translate-x-1/2'}`}
                style={{ left: `${(i / 12) * 100}%` }}
              >
                {String(i * 2).padStart(2, '0')}:00
              </span>
            ))}
          </div>
        </div>
        {rows.map((s) => (
          <div key={s.id} className="flex items-center border-t border-slate-100 py-1.5">
            <div className="sticky left-0 z-20 w-36 shrink-0 truncate bg-surface pr-3 text-sm">
              {s.full_name}
              <div className="text-xs text-slate-400">{labelize(s.role)}</div>
            </div>
            <div className="relative h-8 flex-1 rounded bg-slate-50">
              {nowPct >= 0 && nowPct <= 100 && (
                <div className="absolute inset-y-0 z-10 w-px bg-rose-500" style={{ left: `${nowPct}%` }} title="Now" />
              )}
              {shifts.filter((sh) => sh.staff_id === s.id).map((sh) => {
                const start = Math.max(parse(sh.start_time).getTime(), dayStart)
                const end = Math.min(parse(sh.end_time).getTime(), dayStart + DAY)
                return (
                  <button
                    key={sh.id}
                    onClick={() => onEdit(sh)}
                    title={`${fmtTime(sh.start_time)} to ${fmtTime(sh.end_time)}${sh.flight ? `, ${sh.flight.flight_number}` : ''}${sh.notes ? `, ${sh.notes}` : ''}`}
                    className={`absolute inset-y-0.5 overflow-hidden rounded px-1.5 text-left text-[11px] leading-7 whitespace-nowrap text-white hover:ring-2 hover:ring-slate-400 ${ROLE_COLORS[s.role]}`}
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
    </div>
  )
}

function CoverageHeatmap() {
  const q = useAnalyticsToday()
  if (!q.data) return null
  const { roles, hours, counts } = q.data.staff_coverage
  const rows = roles.map((r, i) => ({ label: labelize(r), values: counts[i] }))
  const gaps = rows.flatMap((r) => r.values.map((v, h) => ({ role: r.label, h, v }))).filter((c) => c.v === 0 && c.h >= 6 && c.h < 23)
  return (
    <ChartCard
      className="mb-6"
      title="Coverage by role and hour, today"
      subtitle={gaps.length
        ? `${gaps.length} role-hours between 06:00 and 23:00 have nobody on duty (gray cells).`
        : 'Every role is covered between 06:00 and 23:00.'}
      table={{
        filename: `staff-coverage-${q.data.date}.csv`,
        columns: [
          { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) },
          ...roles.map((role, i) => ({ key: role, label: labelize(role), align: 'right', value: (r) => counts[i][r.hour] })),
        ],
        rows: hours.map((h) => ({ hour: h })),
      }}
    >
      <Heatmap
        rows={rows}
        columns={hours.map((h) => String(h).padStart(2, '0'))}
        highlightColumn={new Date().getHours()}
        describe={(row, h, v) => `${row.label}, ${hourLabel(h)}: ${v === 0 ? 'nobody' : `${v} on duty`}`}
      />
    </ChartCard>
  )
}

export default function StaffPage() {
  const { isAdmin } = useAuth()
  const [day, setDay] = useState(toDateInput())
  const [q, setQ] = useState('')
  const [editingStaff, setEditingStaff] = useState(null)
  const [editingShift, setEditingShift] = useState(null)

  const range = useMemo(() => {
    const end = new Date(parse(`${day}T00:00:00`).getTime() + 24 * 3600e3)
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
      (shifts.data ?? []).filter((s) => parse(s.start_time) <= now && parse(s.end_time) > now).map((s) => s.staff_id),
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
      options: (flights.data ?? []).map((f) => ({ value: f.id, label: `${f.flight_number}, ${fmtTime(f.scheduled_time)}` })),
    },
    { name: 'notes', type: 'textarea' },
  ]
  const delStaff = (s) => confirm(`Delete ${s.full_name} and all their shifts?`) && staffMut.remove.mutate(s.id)

  return (
    <>
      <PageHeader title="Staff and shifts" subtitle="Rosters and assignments. Overlapping shifts are rejected.">
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <button className="btn-secondary" onClick={() => setEditingStaff({})}>New staff member</button>
          <button className="btn-primary" onClick={() => setEditingShift({})}>New shift</button>
        </div>
      </PageHeader>

      <ErrorBanner error={staffMut.remove.error || shiftMut.remove.error} onDismiss={() => { staffMut.remove.reset(); shiftMut.remove.reset() }} />

      <div className="card mb-6 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <h2 className="font-medium">Shift timeline</h2>
          <input type="date" className="input w-auto" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Timeline date" />
        </div>
        <QueryState query={shifts}>
          {(rows) => <ShiftTimeline day={day} shifts={rows} staff={allStaff.data ?? []} onEdit={setEditingShift} />}
        </QueryState>
      </div>

      <CoverageHeatmap />

      <div className="card min-w-0">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <h2 className="font-medium">Staff directory</h2>
          <input className="input sm:w-64" placeholder="Search name or ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search staff" />
        </div>
        <QueryState query={staff} empty="No staff found.">
          {(rows) => (
            <>
              <ul className="divide-y divide-slate-100 md:hidden">
                {rows.map((s) => (
                  <li key={s.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium">{s.full_name}</div>
                        <div className="text-xs text-slate-500">{s.employee_id}, {labelize(s.role)}</div>
                      </div>
                      <span className="shrink-0 text-sm"><DutyStatus member={s} onShift={onShiftNow.has(s.id)} /></span>
                    </div>
                    <dl className="mt-2"><Meta label="Phone">{s.phone || '—'}</Meta></dl>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditingShift({ staff_id: s.id })}>Add shift</button>
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditingStaff(s)}>Edit</button>
                      {isAdmin && <button className="btn-danger px-2 py-1" onClick={() => delStaff(s)}>Delete</button>}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr><th className="th">ID</th><th className="th">Name</th><th className="th">Role</th><th className="th">Phone</th><th className="th">Status</th><th className="th"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="td font-mono text-slate-500">{s.employee_id}</td>
                        <td className="td font-medium">{s.full_name}</td>
                        <td className="td"><span className="inline-flex items-center gap-1.5"><span className={`size-2 rounded-sm ${ROLE_COLORS[s.role]}`} />{labelize(s.role)}</span></td>
                        <td className="td text-slate-600">{s.phone || '—'}</td>
                        <td className="td"><DutyStatus member={s} onShift={onShiftNow.has(s.id)} /></td>
                        <td className="td text-right">
                          <button className="btn-ghost px-2 py-1" onClick={() => setEditingShift({ staff_id: s.id })}>Add shift</button>
                          <button className="btn-ghost px-2 py-1" onClick={() => setEditingStaff(s)}>Edit</button>
                          {isAdmin && <button className="btn-danger px-2 py-1" onClick={() => delStaff(s)}>Delete</button>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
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
