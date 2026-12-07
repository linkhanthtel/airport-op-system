import { useSearchParams } from 'react-router-dom'
import { change, pctChange, useAnalyticsSummary, useInsights } from '../api/analytics'
import BarList from '../components/charts/BarList'
import ChartCard from '../components/charts/ChartCard'
import ColumnChart from '../components/charts/ColumnChart'
import Legend from '../components/charts/Legend'
import LineChart from '../components/charts/LineChart'
import StatTile from '../components/charts/StatTile'
import { SERIES, fmtNumber } from '../components/charts/theme'
import { PageHeader } from '../components/ui'
import { fmtDay, hourLabel, labelize } from '../lib/format'
import AirsideTab from './analytics/AirsideTab'
import FlightsTab from './analytics/FlightsTab'
import PassengersTab from './analytics/PassengersTab'
import TerminalTab from './analytics/TerminalTab'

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

const TABS = [
  { key: 'overview', label: 'Overview', subtitle: 'Flight performance and incidents, compared with the period before.' },
  { key: 'flights', label: 'Flights and delays', subtitle: 'How late flights ran, why, and when delays build up.' },
  { key: 'passengers', label: 'Passengers', subtitle: 'Passenger and baggage volumes, load factors and aircraft mix.' },
  { key: 'airside', label: 'Airside', subtitle: 'Runway movements, taxi times and weather.' },
  { key: 'terminal', label: 'Terminal', subtitle: 'Queue waits at check-in, security and immigration against targets.' },
]
const SECTION_TAB = { flights: FlightsTab, passengers: PassengersTab, airside: AirsideTab, terminal: TerminalTab }

export default function AnalyticsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0]
  const days = RANGES.includes(Number(params.get('days'))) ? Number(params.get('days')) : 14
  const update = (patch) => {
    const next = new URLSearchParams(params)
    Object.entries(patch).forEach(([k, v]) => next.set(k, v))
    setParams(next, { replace: true })
  }
  const overview = useAnalyticsSummary(days)
  const insights = useInsights(tab.key, days, { enabled: tab.key !== 'overview' })
  const q = tab.key === 'overview' ? overview : insights
  const s = q.data
  const Body = SECTION_TAB[tab.key]

  return (
    <>
      <PageHeader title="Analytics" subtitle={tab.subtitle} />

      <Tabs tabs={TABS} current={tab.key} onChange={(key) => update({ tab: key })} />

      {/* One filter row scopes everything below it. */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span className="text-sm text-slate-600" id="range-label">Period</span>
        <div className="inline-flex rounded-lg bg-slate-200/60 p-1" role="radiogroup" aria-labelledby="range-label">
          {RANGES.map((d) => (
            <button
              key={d}
              role="radio"
              aria-checked={days === d}
              onClick={() => update({ days: d })}
              className={`rounded-md px-3 py-1.5 text-sm whitespace-nowrap ${days === d ? 'bg-raised font-medium shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {d} days
            </button>
          ))}
        </div>
        {s && <span className="text-sm text-slate-500">{fmtDay(s.period.start)} to {fmtDay(s.period.end)}</span>}
        {q.isFetching && <span className="text-xs text-slate-400">Updating…</span>}
      </div>

      <div role="tabpanel" id={`panel-${tab.key}`} aria-labelledby={`tab-${tab.key}`}>
        {q.isLoading && <p className="text-slate-500">Loading analytics…</p>}
        {q.isError && <p className="text-rose-700">{q.error.message}</p>}
        {s && (Body
          ? <div className={`transition-opacity ${q.isPlaceholderData ? 'opacity-60' : ''}`}><Body s={s} loading={q.isPlaceholderData} /></div>
          : <AnalyticsBody s={s} period={`previous ${days} days`} loading={q.isPlaceholderData} />)}
      </div>
    </>
  )
}

/** Text tabs that scroll sideways on narrow screens. Arrow keys move between them. */
function Tabs({ tabs, current, onChange }) {
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t.key === current)
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = tabs[(i + step + tabs.length) % tabs.length]
    onChange(next.key)
    document.getElementById(`tab-${next.key}`)?.focus()
  }
  return (
    <div className="-mx-4 mb-4 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
      <div role="tablist" aria-label="Analytics sections" className="flex gap-1" onKeyDown={onKey}>
        {tabs.map((t) => {
          const on = t.key === current
          return (
            <button
              key={t.key} id={`tab-${t.key}`} role="tab" aria-selected={on} aria-controls={`panel-${t.key}`} tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.key)}
              className={`-mb-px border-b-2 px-3 py-2.5 text-sm whitespace-nowrap transition-colors ${on ? 'border-brand-600 font-medium text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-900'}`}
            >
              {t.label}
            </button>
          )
        })}
      </div>
    </div>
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
