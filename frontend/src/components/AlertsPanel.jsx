import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { useList } from '../api/hooks'
import Badge from './Badge'
import { QueryState } from './ui'
import { fmtDateTime, timeAgo } from '../lib/format'
import usePresence from '../lib/usePresence'
import useOverlay from '../lib/useOverlay'

export function useAlertCount() {
  return useQuery({
    queryKey: ['notifications', 'count'],
    queryFn: () => api('/notifications/count'),
    select: (d) => d.unacknowledged,
  })
}

/** Slide-over list of operational alerts. Full width on phones. */
export default function AlertsPanel({ open, onClose }) {
  const [onlyOpen, setOnlyOpen] = useState(true)
  const qc = useQueryClient()
  const alerts = useList('notifications', { unacknowledged: onlyOpen || undefined, limit: 100 }, { enabled: open })
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] })
  const ack = useMutation({ mutationFn: (id) => api(`/notifications/${id}/ack`, { method: 'POST' }), onSuccess: refresh })
  const ackAll = useMutation({ mutationFn: () => api('/notifications/ack-all', { method: 'POST' }), onSuccess: refresh })

  const { mounted, state } = usePresence(open, 300)
  useOverlay(open, onClose)

  if (!mounted) return null
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Alerts" inert={!open}>
      <div data-state={state} className="fade absolute inset-0 bg-scrim" onClick={onClose} />
      <aside data-state={state} className="slide-right absolute inset-y-0 right-0 flex w-full flex-col bg-surface shadow-xl sm:max-w-md dark:border-l dark:border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-lg font-semibold">Alerts</h2>
          <button className="btn-ghost px-2 py-1" onClick={onClose}>Close</button>
        </div>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2">
          <div className="flex rounded-md bg-slate-100 p-0.5 text-sm">
            {[[true, 'Open'], [false, 'All']].map(([v, label]) => (
              <button
                key={label}
                onClick={() => setOnlyOpen(v)}
                className={`rounded px-3 py-1 ${onlyOpen === v ? 'bg-raised font-medium shadow-sm' : 'text-slate-600'}`}
              >{label}</button>
            ))}
          </div>
          <button className="btn-ghost px-2 py-1 text-sm" disabled={ackAll.isPending} onClick={() => ackAll.mutate()}>
            Acknowledge all
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          <QueryState query={alerts} empty={onlyOpen ? 'No open alerts.' : 'No alerts yet.'}>
            {(rows) => (
              <ul className="divide-y divide-slate-100">
                {rows.map((n) => (
                  <li key={n.id} className={`px-4 py-3 ${n.acknowledged_at ? 'opacity-60' : ''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge value={n.severity} />
                          <span className="text-xs text-slate-500" title={fmtDateTime(n.created_at)}>{timeAgo(n.created_at)}</span>
                        </div>
                        <p className="mt-1 text-sm font-medium break-words">{n.title}</p>
                        {n.body && <p className="mt-0.5 text-sm break-words text-slate-600">{n.body}</p>}
                        <div className="mt-1 flex flex-wrap gap-x-3 text-xs">
                          {n.link && <Link to={n.link} onClick={onClose} className="text-brand-700 hover:underline">Open</Link>}
                          {n.acknowledged_at && (
                            <span className="text-slate-500">
                              Acknowledged {n.acknowledged_by ? `by ${n.acknowledged_by.full_name}` : ''} {timeAgo(n.acknowledged_at)}
                            </span>
                          )}
                        </div>
                      </div>
                      {!n.acknowledged_at && (
                        <button className="btn-secondary shrink-0 px-2 py-1 text-xs" disabled={ack.isPending} onClick={() => ack.mutate(n.id)}>
                          Acknowledge
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </div>
      </aside>
    </div>
  )
}
