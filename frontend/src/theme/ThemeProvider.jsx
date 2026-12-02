import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * Light / dark / system theme. The choice is stored in localStorage and
 * applied to <html> as the "dark" class. index.html applies it before the
 * first paint, so there is no flash of the wrong theme on load.
 */
const KEY = 'theme'
const ThemeContext = createContext(null)
const media = window.matchMedia('(prefers-color-scheme: dark)')
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const readPref = () => {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}
const resolve = (pref) => (pref === 'system' ? (media.matches ? 'dark' : 'light') : pref)

function apply(resolved) {
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#080d19' : '#0f172a')
}

/** Run a DOM-changing callback with a cross-fade, or a colour transition as a fallback. */
function withTransition(update) {
  if (reducedMotion.matches) return update()
  if (document.startViewTransition) {
    document.startViewTransition(() => flushSync(update))
    return
  }
  const root = document.documentElement
  root.classList.add('theme-fade')
  update()
  window.setTimeout(() => root.classList.remove('theme-fade'), 300)
}

export function ThemeProvider({ children }) {
  const [pref, setPref] = useState(readPref)
  const [resolved, setResolved] = useState(() => resolve(readPref()))

  useEffect(() => apply(resolved), [resolved])

  // Follow the OS setting while the preference is "system".
  useEffect(() => {
    if (pref !== 'system') return
    const onChange = () => withTransition(() => setResolved(resolve('system')))
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [pref])

  // Keep several open tabs in step.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== KEY) return
      const next = readPref()
      setPref(next)
      setResolved(resolve(next))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setTheme = useCallback((next) => {
    localStorage.setItem(KEY, next)
    const r = resolve(next)
    withTransition(() => {
      setPref(next)
      setResolved(r)
      apply(r)
    })
  }, [])

  const toggle = useCallback(() => setTheme(resolved === 'dark' ? 'light' : 'dark'), [resolved, setTheme])

  return <ThemeContext.Provider value={{ theme: pref, resolved, setTheme, toggle }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)

export const THEME_OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

/** Segmented Light / Dark / System control. */
export function ThemeSwitch({ className = '', tone = 'nav' }) {
  const { theme, setTheme } = useTheme()
  const track = tone === 'nav' ? 'bg-nav-line' : 'bg-slate-100'
  const on = tone === 'nav' ? 'bg-nav-active text-white shadow-sm' : 'bg-raised font-medium text-slate-900 shadow-sm'
  const off = tone === 'nav' ? 'text-nav-muted hover:text-white' : 'text-slate-600 hover:text-slate-900'
  return (
    <div role="radiogroup" aria-label="Theme" className={`flex rounded-md p-0.5 text-xs ${track} ${className}`}>
      {THEME_OPTIONS.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={theme === o.value}
          onClick={() => setTheme(o.value)}
          className={`flex-1 rounded px-2 py-1.5 transition-colors duration-200 ${theme === o.value ? on : off}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
