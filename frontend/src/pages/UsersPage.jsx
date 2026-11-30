import { useState } from 'react'
import { useList, useResourceMutations } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import Badge from '../components/Badge'
import CrudModal from '../components/CrudModal'
import { ErrorBanner, InlineSelect, PageHeader, QueryState } from '../components/ui'
import { USER_ROLES } from '../lib/options'

const FIELDS = [
  { name: 'email', type: 'email', required: true },
  { name: 'full_name', label: 'Full name', required: true },
  { name: 'password', type: 'password', required: true, placeholder: 'At least 8 characters' },
  { name: 'role', type: 'select', options: USER_ROLES, required: true },
]

export default function UsersPage() {
  const { user: me } = useAuth()
  const [editing, setEditing] = useState(null)
  const users = useList('users')
  const { save } = useResourceMutations('users')
  const quick = useResourceMutations('users').save

  const roleControl = (u) =>
    u.id === me.id ? <Badge value={u.role} /> : (
      <InlineSelect value={u.role} options={USER_ROLES} onChange={(role) => quick.mutate({ id: u.id, data: { role } })} />
    )
  const activeControl = (u) => (
    <label className="inline-flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={u.is_active}
        disabled={u.id === me.id}
        onChange={(e) => quick.mutate({ id: u.id, data: { is_active: e.target.checked } })}
      />
      Active
    </label>
  )

  return (
    <>
      <PageHeader title="Users" subtitle="Console accounts. Admins can delete records and manage users.">
        <button className="btn-primary w-full sm:w-auto" onClick={() => setEditing({})}>New user</button>
      </PageHeader>
      <ErrorBanner error={quick.error} onDismiss={quick.reset} />
      <div className="card min-w-0">
        <QueryState query={users}>
          {(rows) => (
            <>
              <ul className="divide-y divide-slate-100 md:hidden">
                {rows.map((u) => (
                  <li key={u.id} className="px-4 py-3">
                    <div className="font-medium">{u.full_name}{u.id === me.id && <span className="ml-2 text-xs text-slate-400">(you)</span>}</div>
                    <div className="truncate text-sm text-slate-500">{u.email}</div>
                    <div className="mt-2 flex items-center justify-between">{roleControl(u)}{activeControl(u)}</div>
                  </li>
                ))}
              </ul>
              <table className="hidden w-full md:table">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Access</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((u) => (
                    <tr key={u.id}>
                      <td className="td font-medium">{u.full_name}{u.id === me.id && <span className="ml-2 text-xs text-slate-400">(you)</span>}</td>
                      <td className="td text-slate-600">{u.email}</td>
                      <td className="td">{roleControl(u)}</td>
                      <td className="td">{activeControl(u)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </QueryState>
      </div>
      <CrudModal
        entityName="user"
        editing={editing}
        onClose={() => { setEditing(null); save.reset() }}
        fields={FIELDS}
        save={save}
        initial={{ role: 'operator' }}
      />
    </>
  )
}
