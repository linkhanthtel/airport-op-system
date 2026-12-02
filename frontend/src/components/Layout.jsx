import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useLive } from '../live/LiveProvider'
import { ThemeSwitch, useTheme } from '../theme/ThemeProvider'
import usePresence from '../lib/usePresence'
import useOverlay from '../lib/useOverlay'
import AlertsPanel, { useAlertCount } from './AlertsPanel'
import CommandPalette, { SHORTCUT_LABEL, usePaletteShortcut } from './CommandPalette'
import Badge from './Badge'
import Toasts from './Toasts'
import { ALL_PAGES, TAB_PATHS, navGroupsFor, pageFor } from './nav'

const STATUS = {
  live: ['Live', 'text-emerald-700'],
  connecting: ['Connecting', 'text-slate-500'],
  reconnecting: ['Reconnecting', 'text-amber-700'],
  offline: ['Offline', 'text-slate-400'],
}

function Nav({ groups, onNavigate }) {
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Main">
      {groups.map((g) => (
        <div key={g.label}>
          <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-nav-muted/80 uppercase">{g.label}</div>
          <div className="space-y-0.5">
            {g.items.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `relative block rounded-md px-3 py-2 text-sm transition-colors duration-200 before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-sky-400 before:transition-transform before:duration-200 ${
                    isActive
                      ? 'bg-nav-active font-medium text-white before:scale-y-100'
                      : 'text-nav-text before:scale-y-0 hover:bg-nav-hover hover:text-white'
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  )
}

function SearchButton({ onClick, className = '' }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-md border border-nav-line bg-nav-line/50 px-3 py-2 text-left text-sm text-nav-muted transition-colors hover:border-nav-muted/40 hover:text-white ${className}`}
    >
      <span>Go to…</span>
      <kbd className="hidden rounded border border-nav-muted/30 px-1.5 font-sans text-[11px] lg:inline">{SHORTCUT_LABEL}</kbd>
    </button>
  )
}

function UserBox({ user, logout }) {
  return (
    <div className="space-y-3 border-t border-nav-line p-4 text-sm">
      <ThemeSwitch />
      <div>
        <div className="truncate font-medium text-white">{user?.full_name}</div>
        <div className="mt-0.5 flex min-w-0 items-center gap-2 text-xs text-nav-muted">
          <span className="truncate">{user?.email}</span> <Badge value={user?.role} />
        </div>
      </div>
      <button onClick={logout} className="text-xs text-nav-muted transition-colors hover:text-white">Sign out</button>
    </div>
  )
}

function Brand() {
  return <span className="text-lg font-semibold tracking-tight text-white">Airport Ops</span>
}

function Drawer({ open, onClose, groups, user, logout, onSearch }) {
  const { mounted, state } = usePresence(open, 300)
  const panel = useRef(null)
  useOverlay(open, onClose)
  useEffect(() => {
    if (state === 'open') panel.current?.querySelector('a[aria-current="page"], a')?.focus({ preventScroll: true })
  }, [state])
  if (!mounted) return null
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu" inert={!open}>
      <div data-state={state} className="fade absolute inset-0 bg-scrim" onClick={onClose} />
      <aside ref={panel} data-state={state} className="slide-left absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-nav pt-[env(safe-area-inset-top)] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4">
          <Brand />
          <button className="rounded px-2 py-1 text-sm text-nav-text transition-colors hover:text-white" onClick={onClose}>Close</button>
        </div>
        <div className="px-3 pb-4">
          <SearchButton onClick={() => { onClose(); onSearch() }} />
        </div>
        <Nav groups={groups} onNavigate={onClose} />
        <UserBox user={user} logout={logout} />
      </aside>
    </div>
  )
}

/** Bottom tab bar on phones: the four busiest pages and a "More" button for the rest. */
function TabBar({ onMore, moreActive }) {
  const tabs = TAB_PATHS.map((p) => ALL_PAGES.find((x) => x.to === p))
  const tab = 'relative flex flex-1 flex-col items-center justify-center py-2.5 text-xs transition-colors duration-200'
  const marker = 'absolute inset-x-4 top-0 h-0.5 rounded-full bg-sky-600 transition-transform duration-300'
  return (
    <nav
      aria-label="Quick"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `${tab} ${isActive ? 'font-semibold text-sky-700' : 'text-slate-500'}`}>
          {({ isActive }) => (
            <>
              <span className={`${marker} ${isActive ? 'scale-x-100' : 'scale-x-0'}`} />
              {t.short ?? t.label}
            </>
          )}
        </NavLink>
      ))}
      <button onClick={onMore} className={`${tab} ${moreActive ? 'font-semibold text-sky-700' : 'text-slate-500'}`}>
        <span className={`${marker} ${moreActive ? 'scale-x-100' : 'scale-x-0'}`} />
        More
      </button>
    </nav>
  )
}

export default function Layout() {
  const { user, logout, isAdmin } = useAuth()
  const { status } = useLive()
  const { resolved, toggle } = useTheme()
  const { data: alertCount = 0 } = useAlertCount()
  const [menuOpen, setMenuOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const location = useLocation()
  const groups = navGroupsFor(isAdmin)
  const page = pageFor(location.pathname)
  const [statusLabel, statusTone] = STATUS[status]

  usePaletteShortcut(setPaletteOpen)
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const closeAlerts = useCallback(() => setAlertsOpen(false), [])
  const closePalette = useCallback(() => setPaletteOpen(false), [])
  const openAlerts = useCallback(() => setAlertsOpen(true), [])
  const openPalette = useCallback(() => setPaletteOpen(true), [])

  // On navigation: close the menu, start at the top, and name the browser tab.
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo({ top: 0 })
    document.title = page ? `${page.label} - Airport Ops` : 'Airport Ops'
  }, [location.pathname, page])

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only z-[70] rounded-md bg-sky-600 px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-nav lg:flex">
        <div className="px-5 pt-5 pb-4"><Brand /></div>
        <div className="px-3 pb-4"><SearchButton onClick={openPalette} /></div>
        <Nav groups={groups} />
        <UserBox user={user} logout={logout} />
      </aside>

      <Drawer open={menuOpen} onClose={closeMenu} groups={groups} user={user} logout={logout} onSearch={openPalette} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-surface/90 px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur sm:px-6 lg:px-8">
          <button className="btn-secondary px-3 py-1.5 lg:hidden" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen}>
            Menu
          </button>
          <div className="min-w-0">
            <div className="truncate font-semibold lg:hidden">{page?.label ?? 'Airport Ops'}</div>
            <div className="hidden text-sm text-slate-500 lg:block">
              {groups.find((g) => g.items.includes(page))?.label}
              {page && <span className="text-slate-400"> / </span>}
              <span className="font-medium text-slate-800">{page?.label}</span>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button className="btn-ghost hidden px-2.5 py-1.5 sm:inline-flex lg:hidden" onClick={openPalette}>Go to</button>
            <span className={`text-xs font-medium transition-colors duration-300 ${statusTone}`} title="Real-time connection">{statusLabel}</span>
            <button
              className="btn-ghost hidden px-2.5 py-1.5 sm:inline-flex"
              onClick={toggle}
              aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} theme`}
            >
              {resolved === 'dark' ? 'Light' : 'Dark'}
            </button>
            <button className="btn-secondary px-3 py-1.5" onClick={openAlerts}>
              Alerts
              {alertCount > 0 && (
                <span key={alertCount} className="animate-toast-in rounded-full bg-rose-600 px-1.5 text-xs font-semibold text-white tabular-nums">{alertCount}</span>
              )}
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 pb-28 outline-none sm:p-6 sm:pb-28 md:pb-8 lg:p-8">
          <div key={location.pathname} className="animate-page-in">
            <Outlet />
          </div>
        </main>
      </div>

      <TabBar onMore={() => setMenuOpen(true)} moreActive={menuOpen || (page && !TAB_PATHS.includes(page.to))} />
      <AlertsPanel open={alertsOpen} onClose={closeAlerts} />
      <CommandPalette open={paletteOpen} onClose={closePalette} onOpenAlerts={openAlerts} />
      <Toasts />
    </div>
  )
}
