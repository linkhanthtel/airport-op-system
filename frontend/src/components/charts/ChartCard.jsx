import { useState } from 'react'
import { downloadCsv } from './csv'

/**
 * Card that owns a chart's title, legend, table-view toggle (the accessible
 * twin of every chart) and CSV export.
 * table: { columns: [{ key, label, value?, align? }], rows, filename }
 */
export default function ChartCard({ title, subtitle, legend, table, loading, className = '', children }) {
  const [showTable, setShowTable] = useState(false)
  return (
    <section className={`card flex min-w-0 flex-col p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-medium">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {table && (
          <div className="flex shrink-0 gap-1">
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
              {showTable ? 'Show chart' : 'Show table'}
            </button>
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => downloadCsv(table.filename, table.columns, table.rows)}>
              Download CSV
            </button>
          </div>
        )}
      </div>
      {legend && !showTable && <div className="mt-3">{legend}</div>}
      <div className={`mt-3 min-w-0 flex-1 transition-opacity ${loading ? 'opacity-50' : ''}`}>
        {showTable && table ? <DataTable {...table} /> : children}
      </div>
    </section>
  )
}

export function DataTable({ columns, rows, maxHeight = 'max-h-80' }) {
  return (
    <div className={`${maxHeight} overflow-auto rounded border border-slate-100`}>
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50">
          <tr>
            {columns.map((c) => (
              <th key={c.label} scope="col" className={`px-3 py-2 text-xs font-semibold text-slate-500 ${c.align === 'right' ? 'text-right' : 'text-left'}`}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c.label} className={`px-3 py-1.5 whitespace-nowrap ${c.align === 'right' ? 'text-right tabular-nums' : ''}`}>
                  {typeof c.value === 'function' ? c.value(r) : r[c.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
