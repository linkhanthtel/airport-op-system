import ChartCard from '../../components/charts/ChartCard'
import ColumnChart from '../../components/charts/ColumnChart'
import Legend from '../../components/charts/Legend'
import LineChart from '../../components/charts/LineChart'
import ScatterChart from '../../components/charts/ScatterChart'
import StatTile from '../../components/charts/StatTile'
import { fmtNumber } from '../../components/charts/theme'
import { fmtDay, hourLabel } from '../../lib/format'
import { CHECKPOINT_SERIES, KpiGrid, Section, mins, pct, range } from './shared'

/** Target lines, merged when two checkpoints share one. */
function targetLines(t) {
  const byValue = {}
  for (const s of CHECKPOINT_SERIES) (byValue[t[s.key]] ??= []).push(s.label)
  return Object.entries(byValue).map(([v, names]) => ({ value: Number(v), label: `${names.join(' and ')} target, ${v} min` }))
}

export default function TerminalTab({ s, loading }) {
  const k = s.kpis
  const t = s.targets
  const refs = targetLines(t)
  const cpColumns = CHECKPOINT_SERIES.map((c) => ({ key: c.key, label: `${c.label} (min)`, align: 'right' }))
  return (
    <div className="space-y-8">
      <KpiGrid>
        <StatTile label="Average security wait" value={mins(k.avg_security_wait_min)} sub={`Target ${t.security} min`} />
        <StatTile label="90th percentile security wait" value={mins(k.p90_security_wait_min)} sub="9 in 10 passengers waited less" />
        <StatTile label="Security over target" value={pct(k.security_over_target_pct)} sub="Share of readings above target" />
        <StatTile label="Passengers screened" value={fmtNumber(k.passengers_screened)} />
        <StatTile label="Longest wait" value={mins(k.worst_wait_min)} sub="Any checkpoint" />
      </KpiGrid>

      <Section title="Queue waits">
        <ChartCard
          title="Wait time through the day" subtitle="Average wait at each checkpoint, in half-hour steps. Dashed lines are the service targets."
          legend={<Legend items={CHECKPOINT_SERIES} shape="line" />} loading={loading}
          table={{
            filename: `waits-by-time-${range(s)}.csv`,
            columns: [{ key: 'time', label: 'Time' }, ...cpColumns],
            rows: s.by_time,
          }}
        >
          <LineChart
            data={s.by_time} series={CHECKPOINT_SERIES} height={240} xLabel={(d) => d.time} endLabel={false}
            formatValue={mins} refLines={refs} ariaLabel="Average checkpoint wait time by time of day"
          />
        </ChartCard>

        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard
            title="Longest wait each day" subtitle="The worst reading per checkpoint, against target."
            legend={<Legend items={CHECKPOINT_SERIES} shape="line" />} loading={loading}
            table={{
              filename: `daily-peak-wait-${range(s)}.csv`,
              columns: [{ key: 'date', label: 'Date' }, ...cpColumns],
              rows: s.daily_peak,
            }}
          >
            <LineChart
              data={s.daily_peak} series={CHECKPOINT_SERIES} height={220} xLabel={(d) => fmtDay(d.date)} endLabel={false}
              formatValue={mins} refLines={refs} ariaLabel="Longest wait per checkpoint each day"
            />
          </ChartCard>

          <ChartCard
            title="Wait time distribution" subtitle="Number of readings by minutes waited."
            legend={<Legend items={CHECKPOINT_SERIES} />} loading={loading}
            table={{
              filename: `wait-distribution-${range(s)}.csv`,
              columns: [{ key: 'bin', label: 'Minutes' }, ...CHECKPOINT_SERIES.map((c) => ({ key: c.key, label: c.label, align: 'right' }))],
              rows: s.wait_histogram,
            }}
          >
            <ColumnChart
              data={s.wait_histogram} series={CHECKPOINT_SERIES} height={220} labelWidth={44}
              xLabel={(d) => d.bin} tooltipTitle={(d) => `${d.bin} min`} formatValue={(v) => `${fmtNumber(v)} readings`}
              ariaLabel="Number of queue readings by wait time"
            />
          </ChartCard>
        </div>

        <ChartCard
          title="Passengers per hour against wait"
          subtitle="Each dot is one checkpoint in one hour. Waits stay short until a checkpoint nears capacity, then climb quickly."
          legend={<Legend items={CHECKPOINT_SERIES} />} loading={loading}
          table={{
            filename: `throughput-vs-wait-${range(s)}.csv`,
            columns: [
              { key: 'date', label: 'Date' }, { key: 'hour', label: 'Hour', value: (r) => hourLabel(r.hour) }, { key: 'series', label: 'Checkpoint' },
              { key: 'x', label: 'Passengers', align: 'right' }, { key: 'y', label: 'Avg wait (min)', align: 'right' },
            ],
            rows: s.load_vs_wait,
          }}
        >
          <ScatterChart
            points={s.load_vs_wait} series={CHECKPOINT_SERIES} height={260}
            xTitle="Passengers processed in the hour" yTitle="Average wait (min)"
            refLines={[{ axis: 'y', value: t.security, label: `Security target, ${t.security} min` }]}
            tooltip={(p) => ({
              title: `${CHECKPOINT_SERIES.find((c) => c.key === p.series)?.label}, ${fmtDay(p.date)} ${hourLabel(p.hour)}`,
              rows: [{ label: 'passengers', value: fmtNumber(p.x) }, { label: 'avg wait', value: mins(p.y) }],
            })}
            ariaLabel="Passengers per hour against average wait, by checkpoint"
          />
        </ChartCard>
      </Section>
    </div>
  )
}
