import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useLive } from '../live/LiveProvider'
import AlertsPanel, { useAlertCount } from './AlertsPanel'
import Badge from './Badge'
import Toasts from './Toasts'

const NAV = [
  { to: '/', label: 'Dashboard' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/flights', label: 'Flights' },
  { to: '/gates', label: 'Gates and stands' },
  { to: '/staff', label: 'Staff and shifts' },
  { to: '/incidents', label: 'Incidents' },
  { to: '/automation', label: 'Automation' },
]

const STATUS = {
  live: ['Live', 'text-emerald-600'],
  connecting: ['Connecting', 'text-slate-500'],
  reconnecting: ['Reconnecting', 'text-amber-600'],
  offline: ['Offline', 'text-slate-400'],
}

function Nav({ items, onNavigate }) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3">
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            `block rounded-md px-3 py-2.5 text-sm transition ${
              isActive ? 'bg-slate-800 font-medium text-white' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`
          }
        >
          {n.label}
        </NavLink>
      ))}
    </nav>
  )
}

function UserBox({ user, logout }) {
  return (
    <div className="border-t border-slate-800 p-4 text-sm">
      <div className="truncate font-medium text-white">{user?.full_name}</div>
      <div className="mb-3 flex min-w-0 items-center gap-2 text-xs text-slate-400">
        <span className="truncate">{user?.email}</span> <Badge value={user?.role} />
      </div>
      <button onClick={logout} className="text-xs text-slate-400 hover:text-white">Sign out</button>
    </div>
  )
}

export default function Layout() {
  const { user, logout, isAdmin } = useAuth()
  const { status } = useLive()
  const { data: alertCount = 0 } = useAlertCount()
  const [menuOpen, setMenuOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const location = useLocation()
  const items = isAdmin ? [...NAV, { to: '/users', label: 'Users' }] : NAV
  const [statusLabel, statusTone] = STATUS[status]

  useEffect(() => setMenuOpen(false), [location.pathname])

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-slate-900 lg:flex">
        <div className="px-5 py-5 text-lg font-semibold tracking-tight text-white">Airport Ops</div>
        <Nav items={items} />
        <UserBox user={user} logout={logout} />
      </aside>

      {/* Mobile / tablet drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-slate-900">
            <div className="flex items-center justify-between px-5 py-4">
              <span className="text-lg font-semibold text-white">Airport Ops</span>
              <button className="text-sm text-slate-300 hover:text-white" onClick={() => setMenuOpen(false)}>Close</button>
            </div>
            <Nav items={items} onNavigate={() => setMenuOpen(false)} />
            <UserBox user={user} logout={logout} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur sm:px-6 lg:px-8">
          <button className="btn-secondary px-3 py-1.5 lg:hidden" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>
            Menu
          </button>
          <span className="truncate font-semibold lg:hidden">Airport Ops</span>
          <div className="ml-auto flex items-center gap-3">
            <span className={`text-xs font-medium ${statusTone}`} title="Real-time connection">{statusLabel}</span>
            <button className="btn-secondary px-3 py-1.5" onClick={() => setAlertsOpen(true)}>
              Alerts
              {alertCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 text-xs font-semibold text-white tabular-nums">{alertCount}</span>
              )}
            </button>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      <AlertsPanel open={alertsOpen} onClose={() => setAlertsOpen(false)} />
      <Toasts />
    </div>
  )
}
