import { useState } from 'react'
import { change, pctChange, useAnalyticsSummary } from '../api/analytics'
import BarList from '../components/charts/BarList'
import ChartCard from '../components/charts/ChartCard'
import ColumnChart from '../components/charts/ColumnChart'
import Legend from '../components/charts/Legend'
import LineChart from '../components/charts/LineChart'
import StatTile from '../components/charts/StatTile'
import { SERIES, fmtNumber } from '../components/charts/theme'
import { PageHeader } from '../components/ui'
import { fmtDay, hourLabel, labelize } from '../lib/format'

const RANGES = [7, 14, 30, 90]

const OUTCOME_SERIES = [
  { key: 'on_time', label: 'On time', color: SERIES[0] },
  { key: 'delayed', label: 'Delayed', color: SERIES[1] },
  { key: 'cancelled', label: 'Cancelled', color: SERIES[2] },
]
const INCIDENT_SERIES = [
  { key: 'incidents_opened', label: 'Reported', color: SERIES[0] },
  { key: 'incidents_resolved', label: 'Resolved', color: SERIES[1] },
]

export default function AnalyticsPage() {
  const [days, setDays] = useState(14)
  const q = useAnalyticsSummary(days)
  const s = q.data
  const period = `previous ${days} days`

  return (
    <>
      <PageHeader title="Analytics" subtitle="Flight performance and incidents over the selected period, compared with the period before." />

      {/* One filter row scopes everything below it. */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-600" id="range-label">Period</span>
        <div className="inline-flex rounded-lg bg-slate-200/60 p-1" role="radiogroup" aria-labelledby="range-label">
          {RANGES.map((d) => (
            <button
              key={d}
              role="radio"
              aria-checked={days === d}
              onClick={() => setDays(d)}
              className={`rounded-md px-3 py-1.5 text-sm whitespace-nowrap ${days === d ? 'bg-raised font-medium shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {d} days
            </button>
          ))}
        </div>
        {s && <span className="text-sm text-slate-500">{fmtDay(s.period.start)} to {fmtDay(s.period.end)}</span>}
        {q.isFetching && <span className="text-xs text-slate-400">Updating…</span>}
      </div>

      {q.isLoading && <p className="text-slate-500">Loading analytics…</p>}
      {q.isError && <p className="text-rose-700">{q.error.message}</p>}
      {s && <AnalyticsBody s={s} period={period} loading={q.isPlaceholderData} />}
    </>
  )
}

function AnalyticsBody({ s, period, loading }) {
  const k = s.kpis
  const p = s.previous
  const dayLabels = s.daily.map((d) => fmtDay(d.date))
  const trend = (key, format) => ({ values: s.daily.map((d) => d[key]), labels: dayLabels, format })

  return (
    <div className={`space-y-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-6">
        <StatTile
          label="Flights" value={fmtNumber(k.flights)} sub={`${fmtNumber(k.completed)} completed`}
          delta={{ change: pctChange(k.flights, p.flights), unit: '%', period }}
          trend={trend('flights', (v) => `${v} flights`)}
        />
        <StatTile
          label="On-time rate" value={k.on_time_pct === null ? '—' : `${k.on_time_pct}%`}
          sub={`Within ${s.on_time_threshold_min} min of schedule`}
          delta={{ change: change(k.on_time_pct, p.on_time_pct), unit: ' pts', goodWhen: 'up', period }}
          trend={trend('on_time_pct', (v) => `${v}%`)}
        />
        <StatTile
          label="Average delay" value={k.avg_delay_min === null ? '—' : `${k.avg_delay_min} min`}
          sub="Across completed flights"
          delta={{ change: change(k.avg_delay_min, p.avg_delay_min), unit: ' min', goodWhen: 'down', period }}
          trend={trend('avg_delay_min', (v) => `${v} min`)}
        />
        <StatTile
          label="Cancellations" value={fmtNumber(k.cancelled)}
          sub={k.flights ? `${((k.cancelled / k.flights) * 100).toFixed(1)}% of flights` : undefined}
          delta={{ change: change(k.cancelled, p.cancelled), goodWhen: 'down', period, digits: 0 }}
          trend={trend('cancelled', (v) => `${v} cancelled`)}
        />
        <StatTile
          label="Incidents reported" value={fmtNumber(k.incidents_opened)} to="/incidents"
          delta={{ change: change(k.incidents_opened, p.incidents_opened), goodWhen: 'down', period, digits: 0 }}
          trend={trend('incidents_opened', (v) => `${v} reported`)}
        />
        <StatTile
          label="Time to resolve" value={k.avg_resolution_hours === null ? '—' : `${k.avg_resolution_hours} h`}
          sub="Average, resolved incidents"
          delta={{ change: change(k.avg_resolution_hours, p.avg_resolution_hours), unit: ' h', goodWhen: 'down', period }}
        />
      </div>

      <ChartCard
        title="Daily flights by outcome"
        subtitle={`On time means within ${s.on_time_threshold_min} minutes of schedule. Flights still to operate today are not counted.`}
        legend={<Legend items={OUTCOME_SERIES} />}
        loading={loading}
        table={{
          filename: `flights-by-outcome-${s.period.start}-${s.period.end}.csv`,
          columns: [
            { key: 'date', label: 'Date' }, { key: 'flights', label: 'Scheduled', align: 'right' },
            { key: 'on_time', label: 'On time', align: 'right' }, { key: 'delayed', label: 'Delayed', align: 'right' },
            { key: 'cancelled', label: 'Cancelled', align: 'right' }, { key: 'on_time_pct', label: 'On-time %', align: 'right' },
            { key: 'avg_delay_min', label: 'Avg delay (min)', align: 'right' },
          ],
          rows: s.daily,
        }}
      >
        <ColumnChart
          data={s.daily} series={OUTCOME_SERIES} stacked height={220}
          xLabel={(d) => fmtDay(d.date)} labelWidth={56} ariaLabel="Daily flights by outcome"
        />
      </ChartCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="On-time rate" subtitle="Share of completed flights each day that ran on time."
          loading={loading}
          table={{
            filename: `on-time-rate-${s.period.start}-${s.period.end}.csv`,
            columns: [{ key: 'date', label: 'Date' }, { key: 'on_time_pct', label: 'On-time %', align: 'right' }],
            rows: s.daily,
          }}
        >
          <LineChart
            data={s.daily} series={[{ key: 'on_time_pct', label: 'On-time rate', color: SERIES[0] }]}
            yMax={100} area height={200} xLabel={(d) => fmtDay(d.date)} formatValue={(v) => `${v}%`}
            ariaLabel="On-time rate by day"
          />
        </ChartCard>

        <ChartCard
          title="Average delay by airline" subtitle="Completed flights, longest delays first."
          loading={loading}
          table={{
            filename: `delay-by-airline-${s.period.start}-${s.period.end}.csv`,
            columns: [
              { key: 'airline', label: 'Airline' }, { key: 'flights', label: 'Flights', align: 'right' },
              { key: 'avg_delay_min', label: 'Avg delay (min)', align: 'right' }, { key: 'on_time_pct', label: 'On-time %', align: 'right' },
            ],
            rows: s.delay_by_airline,
          }}
        >
          <BarList rows={s.delay_by_airline.map((r) => ({
            label: r.airline, value: r.avg_delay_min, display: `${r.avg_delay_min} min`,
            detail: `${r.on_time_pct}% on time, ${r.flights} flights`,
          }))} />
        </ChartCard>

        <ChartCard
          title="Average delay by hour of day" subtitle="When in the day delays build up, by scheduled hour."
          loading={loading}
          table={{
            filename: `delay-by-hour-${s.period.start}-${s.period.end}.csv`,
            columns: [
              { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) }, { key: 'flights', label: 'Flights', align: 'right' },
              { key: 'avg_delay_min', label: 'Avg delay (min)', align: 'right' },
            ],
            rows: s.delay_by_hour,
          }}
        >
          <ColumnChart
            data={s.delay_by_hour} series={[{ key: 'avg_delay_min', label: 'Average delay', color: SERIES[0] }]}
            xLabel={(d) => String(d.hour).padStart(2, '0')} tooltipTitle={(d) => `${hourLabel(d.hour)}, ${d.flights} flights`}
            formatValue={(v) => `${v} min`} height={180} ariaLabel="Average delay by hour of day"
          />
        </ChartCard>

        <ChartCard
          title="Busiest routes" subtitle="Flights to and from each airport, cancellations excluded."
          loading={loading}
          table={{
            filename: `busiest-routes-${s.period.start}-${s.period.end}.csv`,
            columns: [{ key: 'route', label: 'Airport' }, { key: 'flights', label: 'Flights', align: 'right' }],
            rows: s.busiest_routes,
          }}
        >
          <BarList rows={s.busiest_routes.map((r) => ({ label: r.route, value: r.flights, display: fmtNumber(r.flights) }))} />
        </ChartCard>

        <ChartCard
          title="Incidents reported and resolved" subtitle="Per day."
          legend={<Legend items={INCIDENT_SERIES} />}
          loading={loading}
          table={{
            filename: `incidents-by-day-${s.period.start}-${s.period.end}.csv`,
            columns: [
              { key: 'date', label: 'Date' }, { key: 'incidents_opened', label: 'Reported', align: 'right' },
              { key: 'incidents_resolved', label: 'Resolved', align: 'right' },
            ],
            rows: s.daily,
          }}
        >
          <ColumnChart
            data={s.daily} series={INCIDENT_SERIES} height={180}
            xLabel={(d) => fmtDay(d.date)} labelWidth={56} ariaLabel="Incidents reported and resolved by day"
          />
        </ChartCard>

        <ChartCard
          title="Incidents by category" subtitle="Reported in this period."
          loading={loading}
          table={{
            filename: `incidents-by-category-${s.period.start}-${s.period.end}.csv`,
            columns: [
              { key: 'category', label: 'Category', value: (r) => labelize(r.category) },
              { key: 'count', label: 'Incidents', align: 'right' },
            ],
            rows: s.incidents_by_category,
          }}
        >
          <BarList rows={s.incidents_by_category.filter((r) => r.count > 0).map((r) => ({
            label: labelize(r.category), value: r.count, display: fmtNumber(r.count),
          }))} emptyText="No incidents reported in this period." />
        </ChartCard>
      </div>
    </div>
  )
}
