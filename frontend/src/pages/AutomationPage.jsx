import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { ErrorBanner, PageHeader } from '../components/ui'
import { fmtDateTime } from '../lib/format'

function resultText(n) {
  if (n === null || n === undefined) return 'Not run yet'
  if (n < 0) return 'Failed on last run'
  if (n === 0) return 'Nothing to report'
  return `${n} alert${n === 1 ? '' : 's'} or action${n === 1 ? '' : 's'}`
}

export default function AutomationPage() {
  const { isAdmin } = useAuth()
  const qc = useQueryClient()
  const status = useQuery({ queryKey: ['automation'], queryFn: () => api('/automation'), refetchInterval: 30_000 })
  const run = useMutation({
    mutationFn: () => api('/automation/run', { method: 'POST' }),
    onSuccess: (data) => qc.setQueryData(['automation'], data),
  })
  const s = status.data

  return (
    <>
      <PageHeader title="Automation" subtitle="Rules that watch operations and raise alerts. New alerts appear in Alerts and, if configured, Slack or email.">
        {isAdmin && (
          <button className="btn-primary w-full sm:w-auto" disabled={run.isPending} onClick={() => run.mutate()}>
            {run.isPending ? 'Running…' : 'Run all rules now'}
          </button>
        )}
      </PageHeader>
      <ErrorBanner error={run.error || status.error} onDismiss={run.reset} />

      {s && (
        <>
          <div className="card mb-4 grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:p-5">
            <div>
              <div className="text-xs text-slate-500">Scheduler</div>
              <div className={`font-medium ${s.enabled ? 'text-emerald-700' : 'text-slate-500'}`}>{s.enabled ? 'Running' : 'Off'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Interval</div>
              <div className="font-medium">Every {s.interval_seconds} s</div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <div className="text-xs text-slate-500">Last run</div>
              <div className="font-medium">{s.last_run_at ? fmtDateTime(s.last_run_at) : 'Not yet'}</div>
            </div>
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {s.rules.map((r) => (
              <li key={r.key} className="card p-4">
                <h2 className="font-medium">{r.name}</h2>
                <p className="mt-1 text-sm text-slate-600">{r.description}</p>
                <p className={`mt-3 text-xs font-medium ${r.last_result < 0 ? 'text-rose-700' : 'text-slate-500'}`}>
                  Last run: {resultText(r.last_result)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
