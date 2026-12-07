import BarList from '../../components/charts/BarList'
import ChartCard from '../../components/charts/ChartCard'
import ColumnChart from '../../components/charts/ColumnChart'
import Legend from '../../components/charts/Legend'
import LineChart from '../../components/charts/LineChart'
import ScatterChart from '../../components/charts/ScatterChart'
import StatTile from '../../components/charts/StatTile'
import { SERIES, fmtNumber } from '../../components/charts/theme'
import { fmtDay, hourLabel } from '../../lib/format'
import { KpiGrid, PAX_SERIES, Section, flightTip, pct, range } from './shared'

const ROUTE_SERIES = [
  { key: 'domestic', label: 'Domestic', color: SERIES[0] },
  { key: 'international', label: 'International', color: SERIES[1] },
]

export default function PassengersTab({ s, loading }) {
  const k = s.kpis
  const nowHour = new Date().getHours()
  return (
    <div className="space-y-8">
      <KpiGrid>
        <StatTile label="Passengers" value={fmtNumber(k.passengers)} sub="Arriving and departing" />
        <StatTile label="Per day" value={fmtNumber(k.per_day)} sub="Average" />
        <StatTile label="Load factor" value={pct(k.load_factor_pct)} sub="Passengers as a share of seats" />
        <StatTile label="Checked bags" value={fmtNumber(k.bags)} />
        <StatTile label="Bags per passenger" value={k.bags_per_passenger ?? '—'} sub="Sizes baggage hall staffing" />
      </KpiGrid>

      <Section title="Passenger flow">
        <ChartCard
          title="Passengers per day" subtitle="Completed flights only. Today rises through the day as flights operate."
          legend={<Legend items={PAX_SERIES} shape="line" />} loading={loading}
          table={{
            filename: `passengers-daily-${range(s)}.csv`,
            columns: [{ key: 'date', label: 'Date' }, { key: 'arriving', label: 'Arriving', align: 'right' }, { key: 'departing', label: 'Departing', align: 'right' }],
            rows: s.daily,
          }}
        >
          <LineChart
            data={s.daily} series={PAX_SERIES} height={220} xLabel={(d) => fmtDay(d.date)}
            formatValue={(v) => fmtNumber(v)} ariaLabel="Arriving and departing passengers per day"
          />
        </ChartCard>

        <ChartCard
          title="Average passengers by hour" subtitle="A typical day: use it to plan check-in counters, security lanes and baggage reclaim."
          legend={<Legend items={PAX_SERIES} />} loading={loading}
          table={{
            filename: `passengers-by-hour-${range(s)}.csv`,
            columns: [
              { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) },
              { key: 'arriving', label: 'Arriving', align: 'right' }, { key: 'departing', label: 'Departing', align: 'right' },
            ],
            rows: s.by_hour,
          }}
        >
          <ColumnChart
            data={s.by_hour} series={PAX_SERIES} stacked height={200} highlight={nowHour}
            xLabel={(d) => String(d.hour).padStart(2, '0')} tooltipTitle={(d) => hourLabel(d.hour)}
            ariaLabel="Average arriving and departing passengers by hour of day"
          />
        </ChartCard>
      </Section>

      <Section title="Airlines and aircraft">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Load factor by airline" subtitle="Share of seats filled, highest first." loading={loading}
            table={{
              filename: `load-factor-${range(s)}.csv`,
              columns: [
                { key: 'airline', label: 'Airline' }, { key: 'flights', label: 'Flights', align: 'right' },
                { key: 'passengers', label: 'Passengers', align: 'right' }, { key: 'load_factor_pct', label: 'Load factor %', align: 'right' },
              ],
              rows: s.load_by_airline,
            }}
          >
            <BarList
              max={100}
              rows={s.load_by_airline.map((r) => ({
                label: r.airline, value: r.load_factor_pct, display: pct(r.load_factor_pct),
                detail: `${fmtNumber(r.passengers)} passengers, ${r.flights} flights`,
              }))}
            />
          </ChartCard>

          <ChartCard
            title="Aircraft types" subtitle="Flights by type. Larger types need wide-body stands and longer turnarounds." loading={loading}
            table={{
              filename: `aircraft-mix-${range(s)}.csv`,
              columns: [
                { key: 'type', label: 'Type' }, { key: 'flights', label: 'Flights', align: 'right' },
                { key: 'seats', label: 'Seats', align: 'right' }, { key: 'passengers', label: 'Passengers', align: 'right' },
              ],
              rows: s.aircraft_mix,
            }}
          >
            <BarList
              rows={s.aircraft_mix.map((r) => ({
                label: r.type, value: r.flights, display: fmtNumber(r.flights),
                detail: `${fmtNumber(r.passengers)} of ${fmtNumber(r.seats)} seats filled`,
              }))}
            />
          </ChartCard>
        </div>

        <ChartCard
          title="Passengers against checked bags" subtitle="Each dot is one flight. International flights carry more bags per passenger."
          legend={<Legend items={ROUTE_SERIES} />} loading={loading}
          table={{
            filename: `passengers-vs-bags-${range(s)}.csv`,
            columns: [
              { key: 'date', label: 'Date' }, { key: 'flight', label: 'Flight' }, { key: 'airline', label: 'Airline' },
              { key: 'series', label: 'Route' }, { key: 'x', label: 'Passengers', align: 'right' }, { key: 'y', label: 'Bags', align: 'right' },
            ],
            rows: s.passengers_vs_bags,
          }}
        >
          <ScatterChart
            points={s.passengers_vs_bags} series={ROUTE_SERIES} height={240} trend
            xTitle="Passengers on board" yTitle="Checked bags"
            tooltip={(p) => flightTip(p, [{ label: 'passengers', value: fmtNumber(p.x) }, { label: 'bags', value: fmtNumber(p.y) }])}
            ariaLabel="Passengers against checked bags per flight"
          />
        </ChartCard>
      </Section>
    </div>
  )
}
