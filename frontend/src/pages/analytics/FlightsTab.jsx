import BarList from '../../components/charts/BarList'
import ChartCard from '../../components/charts/ChartCard'
import ColumnChart from '../../components/charts/ColumnChart'
import Legend from '../../components/charts/Legend'
import ScatterChart from '../../components/charts/ScatterChart'
import StatTile from '../../components/charts/StatTile'
import { fmtNumber } from '../../components/charts/theme'
import { fmtDay } from '../../lib/format'
import {
  DELAY_REASON_LABEL, DIRECTION_SERIES, KpiGrid, ON_TIME_MINUTES, Section, WEEKDAYS, clock, flightTip, mins, pct, range,
} from './shared'

const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24]

export default function FlightsTab({ s, loading }) {
  const k = s.kpis
  const reasons = s.delay_reasons.filter((r) => r.minutes > 0)
  return (
    <div className="space-y-8">
      <KpiGrid>
        <StatTile label="Completed flights" value={fmtNumber(k.completed)} sub="Departed or arrived" />
        <StatTile label="Average delay" value={mins(k.avg_delay_min)} sub="Against schedule" />
        <StatTile label="90th percentile delay" value={mins(k.p90_delay_min)} sub="9 in 10 flights were within this" />
        <StatTile label="Delayed flights" value={pct(k.delayed_pct)} sub={`More than ${ON_TIME_MINUTES} min late`} />
        <StatTile label="Delay hours" value={k.delay_hours === null ? '—' : `${fmtNumber(k.delay_hours, 1)} h`} sub="Total minutes lost, in hours" />
      </KpiGrid>

      <Section title="How late, and why">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Delay distribution" subtitle="Completed flights by minutes late. Most should sit in the first two bars."
            legend={<Legend items={DIRECTION_SERIES} />} loading={loading}
            table={{
              filename: `delay-distribution-${range(s)}.csv`,
              columns: [{ key: 'bin', label: 'Minutes late' }, { key: 'arrival', label: 'Arrivals', align: 'right' }, { key: 'departure', label: 'Departures', align: 'right' }],
              rows: s.delay_histogram,
            }}
          >
            <ColumnChart
              data={s.delay_histogram} series={DIRECTION_SERIES} height={200} labelWidth={48}
              xLabel={(d) => d.bin} tooltipTitle={(d) => `${d.bin} min late`} formatValue={(v) => `${v} flights`}
              ariaLabel="Number of flights by minutes late"
            />
          </ChartCard>

          <ChartCard
            title="Delay causes" subtitle={`Minutes lost by cause, flights more than ${ON_TIME_MINUTES} min late.`} loading={loading}
            table={{
              filename: `delay-causes-${range(s)}.csv`,
              columns: [
                { key: 'reason', label: 'Cause', value: (r) => DELAY_REASON_LABEL[r.reason] ?? r.reason },
                { key: 'flights', label: 'Flights', align: 'right' }, { key: 'minutes', label: 'Minutes lost', align: 'right' },
              ],
              rows: s.delay_reasons,
            }}
          >
            <BarList
              rows={reasons.map((r) => ({
                label: DELAY_REASON_LABEL[r.reason] ?? r.reason, value: r.minutes,
                display: `${fmtNumber(r.minutes)} min`, detail: `${r.flights} flights`,
              }))}
              emptyText="No delays over the threshold in this period."
            />
          </ChartCard>
        </div>
      </Section>

      <Section title="When delays happen">
        <ChartCard
          title="Delay by scheduled time of day"
          subtitle="Each dot is one flight. Delays tend to build through the day as late aircraft knock on to later flights."
          legend={<Legend items={DIRECTION_SERIES} />} loading={loading}
          table={{
            filename: `delay-by-time-${range(s)}.csv`,
            columns: [
              { key: 'date', label: 'Date' }, { key: 'flight', label: 'Flight' }, { key: 'airline', label: 'Airline' },
              { key: 'series', label: 'Direction' }, { key: 'x', label: 'Scheduled', value: (r) => clock(r.x) },
              { key: 'y', label: 'Delay (min)', align: 'right' },
            ],
            rows: s.hour_vs_delay,
          }}
        >
          <ScatterChart
            points={s.hour_vs_delay} series={DIRECTION_SERIES} height={260}
            xDomain={[0, 24]} xTicks={HOUR_TICKS} formatX={clock} xTitle="Scheduled time" yTitle="Delay (min)"
            refLines={[{ axis: 'y', value: ON_TIME_MINUTES, label: `On-time limit, ${ON_TIME_MINUTES} min` }]}
            tooltip={(p) => flightTip(p, [{ label: 'min late', value: fmtNumber(p.y) }, { label: 'scheduled', value: clock(p.x) }])}
            ariaLabel="Flight delay against scheduled time of day"
          />
        </ChartCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Turnaround time against departure delay"
            subtitle="Departures only. Short ground times leave little room to recover a late arrival."
            loading={loading}
            table={{
              filename: `turnaround-vs-delay-${range(s)}.csv`,
              columns: [
                { key: 'date', label: 'Date' }, { key: 'flight', label: 'Flight' }, { key: 'airline', label: 'Airline' },
                { key: 'x', label: 'Turnaround (min)', align: 'right' }, { key: 'y', label: 'Delay (min)', align: 'right' },
              ],
              rows: s.turnaround_vs_delay,
            }}
          >
            <ScatterChart
              points={s.turnaround_vs_delay} series={DIRECTION_SERIES.slice(1)} height={220} trend
              xTitle="Planned turnaround (min)" yTitle="Departure delay (min)"
              tooltip={(p) => flightTip(p, [{ label: 'min late', value: fmtNumber(p.y) }, { label: 'min turnaround', value: fmtNumber(p.x) }])}
              ariaLabel="Turnaround time against departure delay"
            />
          </ChartCard>

          <ChartCard
            title="Average delay by day of week" subtitle="Completed flights, by scheduled day." loading={loading}
            table={{
              filename: `delay-by-weekday-${range(s)}.csv`,
              columns: [
                { key: 'weekday', label: 'Day', value: (r) => WEEKDAYS[r.weekday] },
                { key: 'flights', label: 'Flights', align: 'right' }, { key: 'avg_delay_min', label: 'Avg delay (min)', align: 'right' },
              ],
              rows: s.delay_by_weekday,
            }}
          >
            <ColumnChart
              data={s.delay_by_weekday} series={[{ key: 'avg_delay_min', label: 'Average delay', color: DIRECTION_SERIES[0].color }]}
              height={200} xLabel={(d) => WEEKDAYS[d.weekday]} tooltipTitle={(d) => `${WEEKDAYS[d.weekday]}, ${d.flights} flights`}
              formatValue={mins} refLines={[{ value: ON_TIME_MINUTES, label: `${ON_TIME_MINUTES} min` }]}
              ariaLabel="Average delay by day of week"
            />
          </ChartCard>
        </div>
      </Section>
      <p className="text-xs text-slate-500">Period {fmtDay(s.period.start)} to {fmtDay(s.period.end)}.</p>
    </div>
  )
}
