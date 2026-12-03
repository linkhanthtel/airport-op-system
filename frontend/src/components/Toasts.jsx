import { useNavigate } from 'react-router-dom'
import { useLive } from '../live/LiveProvider'

const TONE = {
  critical: 'border-l-rose-600',
  warning: 'border-l-amber-500',
  info: 'border-l-sky-500',
}

/** New alerts pushed over the WebSocket. Critical ones stay until dismissed. */
export default function Toasts() {
  const { toasts, dismiss } = useLive()
  const navigate = useNavigate()
  if (!toasts.length) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(3.25rem+env(safe-area-inset-bottom))] z-40 md:bottom-0 flex flex-col items-stretch gap-2 p-3 sm:inset-x-auto sm:right-0 sm:w-96 sm:p-4" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`animate-toast-in pointer-events-auto rounded-lg border border-l-4 border-slate-200 bg-surface p-3 shadow-lg ${TONE[t.severity]}`}>
          <div className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{t.severity} alert</div>
          <p className="mt-0.5 text-sm font-medium break-words">{t.title}</p>
          {t.body && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{t.body}</p>}
          <div className="mt-2 flex gap-3 text-sm">
            {t.link && (
              <button className="font-medium text-brand-700 hover:underline" onClick={() => { navigate(t.link); dismiss(t.id) }}>View</button>
            )}
            <button className="text-slate-500 hover:text-slate-800" onClick={() => dismiss(t.id)}>Dismiss</button>
          </div>
        </div>
      ))}
    </div>
  )
}
