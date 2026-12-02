import { useEffect, useState } from 'react'

/**
 * Keeps an overlay mounted long enough to play its exit transition.
 * Returns { mounted, state } where state is "open" or "closed"; put it on
 * the element as data-state and let CSS (index.css) animate between them.
 */
export default function usePresence(open, duration = 300) {
  const [mounted, setMounted] = useState(open)
  const [state, setState] = useState(open ? 'open' : 'closed')

  useEffect(() => {
    if (open) {
      setMounted(true)
      // Two frames: mount in the closed state, then switch so the browser transitions.
      let id2
      const id = requestAnimationFrame(() => { id2 = requestAnimationFrame(() => setState('open')) })
      return () => { cancelAnimationFrame(id); cancelAnimationFrame(id2) }
    }
    setState('closed')
    const t = window.setTimeout(() => setMounted(false), duration)
    return () => window.clearTimeout(t)
  }, [open, duration])

  return { mounted, state }
}
