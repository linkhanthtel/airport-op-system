import BarList from '../../components/charts/BarList'
import ChartCard from '../../components/charts/ChartCard'
import ColumnChart from '../../components/charts/ColumnChart'
import Legend from '../../components/charts/Legend'
import LineChart from '../../components/charts/LineChart'
import ScatterChart from '../../components/charts/ScatterChart'
import StatTile from '../../components/charts/StatTile'
import { SERIES, fmtNumber } from '../../components/charts/theme'
import { fmtDateTime, hourLabel } from '../../lib/format'
import WeatherReadout from '../../components/WeatherReadout'
import { KpiGrid, Section, mins, range } from './shared'

const MOVEMENT_SERIES = [
  { key: 'avg_movements', label: 'Average day', color: SERIES[0] },
  { key: 'peak_movements', label: 'Busiest day', color: SERIES[1] },
]
const TAXI_SERIES = [
  { key: 'taxi_out_min', label: 'Taxi out', color: SERIES[1] },
  { key: 'taxi_in_min', label: 'Taxi in', color: SERIES[0] },
]
const RUNWAY_SERIES = [
  { key: 'arrivals', label: 'Arrivals', color: SERIES[0] },
  { key: 'departures', label: 'Departures', color: SERIES[1] },
]
const WIND_SERIES = [
  { key: 'wind_kt', label: 'Wind', color: SERIES[0] },
  { key: 'gust_kt', label: 'Gusts', color: SERIES[1] },
]
const WEATHER_POINT_SERIES = [
  { key: 'other', label: 'Other hours', color: SERIES[0] },
  { key: 'storm', label: 'Thunderstorm', color: SERIES[1] },
]

export default function AirsideTab({ s, loading }) {
  const k = s.kpis
  const cap = s.targets.runway_capacity_per_hour
  const w72 = s.weather_72h
  const shortTime = (d) => d.time.slice(11, 16)
  return (
    <div className="space-y-8">
      <KpiGrid>
        <StatTile label="Runway movements" value={fmtNumber(k.movements)} sub="Take-offs and landings" />
        <StatTile label="Busiest hour" value={fmtNumber(k.peak_hour_movements)} sub={`Movements; capacity ${cap}`} />
        <StatTile label="Average taxi out" value={mins(k.avg_taxi_out_min)} sub="Stand to take-off" />
        <StatTile label="Average taxi in" value={mins(k.avg_taxi_in_min)} sub="Landing to stand" />
        <StatTile label="Thunderstorm hours" value={fmtNumber(k.storm_hours)} sub="Hours with storms reported" />
      </KpiGrid>

      <section className="card p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-medium">Latest weather observation</h2>
          {s.latest && <span className="text-sm text-slate-500">{fmtDateTime(s.latest.observed_at)}</span>}
        </div>
        <WeatherReadout w={s.latest} runway={s.latest?.runway_in_use} />
      </section>

      <Section title="Runway and taxiways">
        <ChartCard
          title="Movements by hour" subtitle={`Take-offs and landings per hour. Runway capacity is ${cap} per hour.`}
          legend={<Legend items={MOVEMENT_SERIES} />} loading={loading}
          table={{
            filename: `movements-by-hour-${range(s)}.csv`,
            columns: [
              { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) },
              { key: 'avg_movements', label: 'Average', align: 'right' }, { key: 'peak_movements', label: 'Busiest day', align: 'right' },
            ],
            rows: s.hourly,
          }}
        >
          <ColumnChart
            data={s.hourly} series={MOVEMENT_SERIES} height={200}
            xLabel={(d) => String(d.hour).padStart(2, '0')} tooltipTitle={(d) => hourLabel(d.hour)}
            formatValue={(v) => fmtNumber(v, 1)} ariaLabel="Average and busiest-day runway movements by hour"
          />
        </ChartCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Taxi time by hour" subtitle="Average minutes between stand and runway."
            legend={<Legend items={TAXI_SERIES} shape="line" />} loading={loading}
            table={{
              filename: `taxi-time-by-hour-${range(s)}.csv`,
              columns: [
                { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) },
                { key: 'taxi_out_min', label: 'Taxi out (min)', align: 'right' }, { key: 'taxi_in_min', label: 'Taxi in (min)', align: 'right' },
              ],
              rows: s.hourly,
            }}
          >
            <LineChart
              data={s.hourly} series={TAXI_SERIES} height={200} xLabel={(d) => hourLabel(d.hour)}
              formatValue={mins} ariaLabel="Average taxi-out and taxi-in time by hour"
            />
          </ChartCard>

          <ChartCard
            title="Runway use" subtitle="The runway direction is set by the wind: aircraft take off and land into it." loading={loading}
            legend={<Legend items={RUNWAY_SERIES} />}
            table={{
              filename: `runway-use-${range(s)}.csv`,
              columns: [{ key: 'runway', label: 'Runway' }, { key: 'arrivals', label: 'Arrivals', align: 'right' }, { key: 'departures', label: 'Departures', align: 'right' }],
              rows: s.runway_usage,
            }}
          >
            <ColumnChart
              data={s.runway_usage} series={RUNWAY_SERIES} height={200} xLabel={(d) => `Runway ${d.runway}`}
              labelWidth={80} ariaLabel="Arrivals and departures by runway"
            />
          </ChartCard>
        </div>

        <ChartCard
          title="Traffic against taxi-out time"
          subtitle="Each dot is one hour on one day. Busier hours mean queues at the holding point and longer taxi-out."
          loading={loading}
          table={{
            filename: `traffic-vs-taxi-${range(s)}.csv`,
            columns: [
              { key: 'date', label: 'Date' }, { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) },
              { key: 'x', label: 'Movements', align: 'right' }, { key: 'y', label: 'Avg taxi out (min)', align: 'right' },
            ],
            rows: s.congestion,
          }}
        >
          <ScatterChart
            points={s.congestion} series={[{ key: 'departures', label: 'Hour', color: SERIES[0] }]} height={220} trend jitter={0.35}
            xTitle="Movements in the hour" yTitle="Average taxi out (min)"
            tooltip={(p) => ({ title: `${p.date}, ${hourLabel(p.hour)}`, rows: [{ label: 'movements', value: fmtNumber(p.x) }, { label: 'taxi out', value: mins(p.y) }] })}
            ariaLabel="Movements per hour against average taxi-out time"
          />
        </ChartCard>
      </Section>

      <Section title="Weather">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Wind, last 72 hours" subtitle="Knots. Gusts are reported only when they exceed the mean wind."
            legend={<Legend items={WIND_SERIES} shape="line" />} loading={loading}
            table={{
              filename: `wind-72h-${range(s)}.csv`,
              columns: [{ key: 'time', label: 'Time' }, { key: 'wind_kt', label: 'Wind (kt)', align: 'right' }, { key: 'gust_kt', label: 'Gusts (kt)', align: 'right' }, { key: 'condition', label: 'Conditions' }],
              rows: w72,
            }}
          >
            <LineChart
              data={w72} series={WIND_SERIES} height={200} endLabel={false} xLabel={shortTime} tooltipTitle={(d) => fmtDateTime(d.time)}
              formatValue={(v) => `${fmtNumber(v)} kt`} ariaLabel="Wind and gust speed over the last 72 hours"
            />
          </ChartCard>

          <ChartCard
            title="Visibility, last 72 hours" subtitle="Kilometres. Below 5 km, low-visibility procedures may slow arrivals."
            loading={loading}
            table={{
              filename: `visibility-72h-${range(s)}.csv`,
              columns: [{ key: 'time', label: 'Time' }, { key: 'visibility_km', label: 'Visibility (km)', align: 'right' }, { key: 'condition', label: 'Conditions' }],
              rows: w72,
            }}
          >
            <LineChart
              data={w72} series={[{ key: 'visibility_km', label: 'Visibility', color: SERIES[0] }]} height={200} area endLabel={false}
              xLabel={shortTime} tooltipTitle={(d) => `${fmtDateTime(d.time)}, ${d.condition}`}
              formatValue={(v) => `${fmtNumber(v, 1)} km`} refLines={[{ value: 5, label: '5 km' }]}
              ariaLabel="Visibility over the last 72 hours"
            />
          </ChartCard>

          <ChartCard
            title="Wind against delay" subtitle="Each dot is one hour. Strong gusts and storms push delays up."
            legend={<Legend items={WEATHER_POINT_SERIES} />} loading={loading}
            table={{
              filename: `wind-vs-delay-${range(s)}.csv`,
              columns: [
                { key: 'date', label: 'Date' }, { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) }, { key: 'condition', label: 'Conditions' },
                { key: 'x', label: 'Wind or gust (kt)', align: 'right' }, { key: 'y', label: 'Avg delay (min)', align: 'right' },
              ],
              rows: s.wind_vs_delay,
            }}
          >
            <ScatterChart
              points={s.wind_vs_delay} series={WEATHER_POINT_SERIES} height={220} trend jitter={0.4}
              xTitle="Strongest wind or gust (kt)" yTitle="Average delay (min)"
              tooltip={(p) => ({ title: `${p.date}, ${hourLabel(p.hour)}`, rows: [{ label: 'kt', value: fmtNumber(p.x) }, { label: 'avg delay', value: mins(p.y) }, { label: '', value: p.condition }] })}
              ariaLabel="Wind speed against average delay per hour"
            />
          </ChartCard>

          <ChartCard
            title="Weather conditions" subtitle="Hours observed in each condition." loading={loading}
            table={{
              filename: `conditions-${range(s)}.csv`,
              columns: [{ key: 'condition', label: 'Conditions' }, { key: 'hours', label: 'Hours', align: 'right' }],
              rows: s.conditions,
            }}
          >
            <BarList rows={s.conditions.map((r) => ({ label: r.condition, value: r.hours, display: `${fmtNumber(r.hours)} h` }))} />
          </ChartCard>
        </div>
      </Section>
    </div>
  )
}
