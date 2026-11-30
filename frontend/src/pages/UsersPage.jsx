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

  return (
    <>
      <PageHeader title="Users" subtitle="Console accounts. Admins can delete records and manage users.">
        <button className="btn-primary" onClick={() => setEditing({})}>+ New user</button>
      </PageHeader>
      <ErrorBanner error={quick.error} onDismiss={quick.reset} />
      <div className="card overflow-x-auto">
        <QueryState query={users}>
          {(rows) => (
            <table className="w-full">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr><th className="th">Name</th><th className="th">Email</th><th className="th">Role</th><th className="th">Active</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((u) => (
                  <tr key={u.id}>
                    <td className="td font-medium">{u.full_name}</td>
                    <td className="td text-slate-600">{u.email}</td>
                    <td className="td">
                      {u.id === me.id ? <Badge value={u.role} /> : (
                        <InlineSelect value={u.role} options={USER_ROLES} onChange={(role) => quick.mutate({ id: u.id, data: { role } })} />
                      )}
                    </td>
                    <td className="td">
                      <input
                        type="checkbox"
                        checked={u.is_active}
                        disabled={u.id === me.id}
                        onChange={(e) => quick.mutate({ id: u.id, data: { is_active: e.target.checked } })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
