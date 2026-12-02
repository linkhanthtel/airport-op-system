import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useTheme } from '../theme/ThemeProvider'
import usePresence from '../lib/usePresence'
import useOverlay from '../lib/useOverlay'
import { ALL_PAGES } from './nav'

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
export const SHORTCUT_LABEL = isMac ? 'Cmd K' : 'Ctrl K'

/** Opens on Ctrl/Cmd+K or "/" (outside text fields). */
export function usePaletteShortcut(setOpen) {
  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((v) => !v)
      } else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])
}

function score(item, q) {
  if (!q) return 1
  const label = item.label.toLowerCase()
  if (label.startsWith(q)) return 3
  if (label.includes(q)) return 2
  return `${item.hint ?? ''} ${item.keywords ?? ''}`.toLowerCase().includes(q) ? 1 : 0
}

/** "Go to" search: jump to any page or run a common action from the keyboard. */
export default function CommandPalette({ open, onClose, onOpenAlerts }) {
  const { mounted, state } = usePresence(open, 200)
  const navigate = useNavigate()
  const { isAdmin, logout } = useAuth()
  const { resolved, setTheme } = useTheme()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const listId = useId()
  useOverlay(open, onClose)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    const t = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => window.clearTimeout(t)
  }, [open])

  const items = useMemo(() => {
    const pages = ALL_PAGES.filter((p) => !p.admin || isAdmin).map((p) => ({
      id: `page:${p.to}`, group: 'Pages', label: p.label, hint: p.hint, keywords: p.keywords, run: () => navigate(p.to),
    }))
    const actions = [
      { id: 'alerts', label: 'Open alerts', hint: 'Operational alerts that need attention', keywords: 'notifications', run: onOpenAlerts },
      resolved === 'dark'
        ? { id: 'light', label: 'Switch to light theme', keywords: 'appearance mode colour color', run: () => setTheme('light') }
        : { id: 'dark', label: 'Switch to dark theme', keywords: 'appearance mode night colour color', run: () => setTheme('dark') },
      { id: 'system', label: 'Match the system theme', keywords: 'appearance mode auto', run: () => setTheme('system') },
      { id: 'logout', label: 'Sign out', keywords: 'log out logout exit', run: logout },
    ].map((a) => ({ ...a, group: 'Actions' }))
    const q = query.trim().toLowerCase()
    return [...pages, ...actions]
      .map((it) => ({ it, s: score(it, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => (q ? b.s - a.s : 0))
      .map((x) => x.it)
  }, [query, isAdmin, resolved, navigate, setTheme, logout, onOpenAlerts])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const choose = (item) => {
    inputRef.current?.blur()
    onClose()
    item?.run()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(items.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(items.length - 1) }
    else if (e.key === 'Enter') { e.preventDefault(); choose(items[active]) }
  }

  if (!mounted) return null
  let lastGroup = null
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-[12vh] sm:p-4 sm:pt-[14vh]" role="dialog" aria-modal="true" aria-label="Go to" inert={!open}>
      <div data-state={state} className="fade absolute inset-0 bg-scrim" onClick={onClose} />
      <div data-state={state} className="pop relative flex max-h-[70dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-surface shadow-2xl">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Go to a page or run an action"
            className="w-full bg-transparent py-3.5 text-base outline-none placeholder:text-slate-400 sm:text-sm"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
          />
          <button className="btn-ghost shrink-0 px-2 py-1 text-xs" onClick={onClose}>Esc</button>
        </div>
        <ul ref={listRef} id={listId} role="listbox" className="flex-1 overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-500">Nothing matches "{query}".</li>}
          {items.map((it, i) => {
            const heading = it.group !== lastGroup ? it.group : null
            lastGroup = it.group
            return (
              <li key={it.id} role="presentation">
                {heading && <div className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">{heading}</div>}
                <div
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(it)}
                  className={`cursor-pointer rounded-md px-3 py-2 transition-colors duration-100 ${i === active ? 'bg-sky-50 text-sky-800' : 'text-slate-700'}`}
                >
                  <div className="text-sm font-medium">{it.label}</div>
                  {it.hint && <div className={`truncate text-xs ${i === active ? 'text-sky-700' : 'text-slate-500'}`}>{it.hint}</div>}
                </div>
              </li>
            )
          })}
        </ul>
        <div className="hidden gap-4 border-t border-slate-200 px-4 py-2 text-[11px] text-slate-500 sm:flex">
          <span>Up and Down to move</span><span>Enter to open</span><span>Esc to close</span>
        </div>
      </div>
    </div>
  )
}
