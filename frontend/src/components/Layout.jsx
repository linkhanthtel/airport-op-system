import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Badge from './Badge'

const NAV = [
  { to: '/', label: 'Dashboard', icon: '▦' },
  { to: '/flights', label: 'Flights', icon: '✈' },
  { to: '/gates', label: 'Gates & Stands', icon: '⛩' },
  { to: '/staff', label: 'Staff & Shifts', icon: '👥' },
  { to: '/incidents', label: 'Incidents', icon: '⚠' },
]

export default function Layout() {
  const { user, logout, isAdmin } = useAuth()
  const items = isAdmin ? [...NAV, { to: '/users', label: 'Users', icon: '🔑' }] : NAV

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col bg-slate-900 text-slate-300">
        <div className="px-5 py-5 text-lg font-semibold text-white">✈ Airport Ops</div>
        <nav className="flex-1 space-y-1 px-3">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${
                  isActive ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/60 hover:text-white'
                }`
              }
            >
              <span className="w-5 text-center">{n.icon}</span>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-800 p-4 text-sm">
          <div className="font-medium text-white">{user?.full_name}</div>
          <div className="mb-3 flex items-center gap-2 text-xs text-slate-400">
            {user?.email} <Badge value={user?.role} />
          </div>
          <button onClick={logout} className="text-xs text-slate-400 hover:text-white">Sign out →</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  )
}
