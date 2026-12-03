export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function QueryState({ query, empty = 'Nothing here yet.', children }) {
  if (query.isLoading) return <p className="p-6 text-sm text-slate-500">Loading…</p>
  if (query.isError) return <p className="p-6 text-sm text-rose-700">{query.error.message}</p>
  if (Array.isArray(query.data) && query.data.length === 0)
    return <p className="p-6 text-sm text-slate-500">{empty}</p>
  return children(query.data)
}

/** Small inline <select> used for quick status changes in tables. */
export function InlineSelect({ value, options, onChange, disabled }) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="rounded border border-transparent bg-transparent py-0.5 text-sm hover:border-slate-300 focus:border-brand-500 focus:outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label ?? o.value.replaceAll('_', ' ')}</option>
      ))}
    </select>
  )
}

export function ErrorBanner({ error, onDismiss }) {
  if (!error) return null
  return (
    <div className="mb-4 flex items-center justify-between rounded-md bg-rose-50 px-4 py-2 text-sm text-rose-700">
      <span>{error.message}</span>
      {onDismiss && <button onClick={onDismiss} className="ml-4 font-medium">Dismiss</button>}
    </div>
  )
}

/** Label + control wrapper used by filter bars. */
export function Field({ label, className = '', children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-xs text-slate-500">{label}</span>
      {children}
    </label>
  )
}

/** Two-column label/value line used in mobile cards. */
export function Meta({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">{label}</dt>
      <dd className="truncate text-sm">{children}</dd>
    </div>
  )
}
