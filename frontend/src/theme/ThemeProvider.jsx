import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { MoonIcon, SunIcon } from './icons'

/**
 * Light or dark theme. The choice is stored in localStorage (light until
 * the user picks dark) and applied to <html> as the "dark" class.
 * index.html applies it before the first paint, so there is no flash of
 * the wrong theme on load.
 */
const KEY = 'theme'
const ThemeContext = createContext(null)
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

const readTheme = () => (localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light')

function apply(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#1e1e1e' : '#f5f7fa')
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
  const [theme, setThemeState] = useState(readTheme)

  useEffect(() => apply(theme), [theme])

  // Keep several open tabs in step.
  useEffect(() => {
    const onStorage = (e) => e.key === KEY && setThemeState(readTheme())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setTheme = useCallback((next) => {
    localStorage.setItem(KEY, next)
    withTransition(() => {
      setThemeState(next)
      apply(next)
    })
  }, [])

  const toggle = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  // "resolved" is kept as an alias so callers read naturally.
  return <ThemeContext.Provider value={{ theme, resolved: theme, setTheme, toggle }}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)

export const THEME_OPTIONS = [
  { value: 'light', label: 'Light theme', Icon: SunIcon },
  { value: 'dark', label: 'Dark theme', Icon: MoonIcon },
]

/** Compact Light / Dark control: icons, with names for screen readers and on hover. */
export function ThemeSwitch({ className = '', tone = 'nav' }) {
  const { theme, setTheme } = useTheme()
  const track = tone === 'nav' ? 'bg-nav-line' : 'bg-slate-100'
  const on = tone === 'nav' ? 'bg-nav-raised text-nav-strong shadow-sm' : 'bg-raised text-slate-900 shadow-sm'
  const off = tone === 'nav' ? 'text-nav-muted hover:text-nav-strong' : 'text-slate-500 hover:text-slate-900'
  return (
    <div role="radiogroup" aria-label="Theme" className={`inline-flex rounded-lg p-0.5 ${track} ${className}`}>
      {THEME_OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={theme === value}
          aria-label={label}
          title={label}
          onClick={() => setTheme(value)}
          className={`grid h-7 w-9 place-items-center rounded-md transition-colors duration-200 ${theme === value ? on : off}`}
        >
          <Icon />
        </button>
      ))}
    </div>
  )
}

/** One-tap light/dark toggle for the header. The icon shows the current theme and turns as it changes. */
export function ThemeToggle({ className = '' }) {
  const { resolved, toggle } = useTheme()
  const dark = resolved === 'dark'
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme'
  const icon = 'col-start-1 row-start-1 transition-[transform,opacity] duration-300 ease-out'
  return (
    <button onClick={toggle} aria-label={label} title={label} className={`btn-ghost grid size-9 place-items-center p-0 ${className}`}>
      <SunIcon className={`${icon} ${dark ? 'scale-50 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100'}`} />
      <MoonIcon className={`${icon} ${dark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-90 opacity-0'}`} />
    </button>
  )
}
