import { useId, useRef } from 'react'
import usePresence from '../lib/usePresence'
import useOverlay from '../lib/useOverlay'

/**
 * Bottom sheet on phones, centred dialog from the sm breakpoint up. It
 * slides or scales in and out; while closing it keeps showing what it showed
 * when open, so callers can clear their state straight away.
 */
export default function Modal({ title, open, onClose, children, wide = false }) {
  const { mounted, state } = usePresence(open, 300)
  const titleId = useId()
  const last = useRef({ title, children })
  if (open) last.current = { title, children }
  useOverlay(open, onClose)

  if (!mounted) return null
  const shown = open ? { title, children } : last.current
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-start sm:p-4 sm:pt-16" role="dialog" aria-modal="true" aria-labelledby={titleId} inert={!open}>
      <div data-state={state} className="fade absolute inset-0 bg-scrim" onClick={onClose} />
      <div
        data-state={state}
        className={`sheet relative max-h-[92dvh] w-full overflow-y-auto rounded-t-xl bg-surface p-5 shadow-xl sm:rounded-lg sm:p-6 dark:ring-1 dark:ring-slate-200 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}
      >
        <div className="mx-auto -mt-2 mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold">{shown.title}</h2>
          <button className="btn-ghost px-2 py-1" onClick={onClose}>Close</button>
        </div>
        {shown.children}
      </div>
    </div>
  )
}
