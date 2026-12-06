import { DataTable } from './ChartCard'
import { downloadCsv } from './csv'

/** A table in its own card, always shown, with CSV export. */
export default function TableCard({ title, subtitle, columns, rows, filename, empty = 'No rows.', maxHeight, className = '' }) {
  return (
    <section className={`card flex min-w-0 flex-col p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-medium">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {rows.length > 0 && (
          <button className="btn-ghost shrink-0 px-2 py-1 text-xs" onClick={() => downloadCsv(filename, columns, rows)}>Download CSV</button>
        )}
      </div>
      <div className="mt-3 min-w-0 flex-1">
        {rows.length ? <DataTable columns={columns} rows={rows} maxHeight={maxHeight} /> : <p className="text-sm text-slate-500">{empty}</p>}
      </div>
    </section>
  )
}
