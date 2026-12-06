import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useFlightPaths, useRouteNetwork } from '../../api/map'
import ChartCard from '../charts/ChartCard'
import { fmtTime } from '../../lib/format'
import FlightGlobe, { MapLegend } from './FlightGlobe'
import TableCard from '../charts/TableCard'
import { airborneAt } from './geo'

/** Dashboard card: the live map with the aircraft in the air now. */
export default function LiveMiniMap() {
  const paths = useFlightPaths()
  const network = useRouteNetwork(14)
  const [now, setNow] = useState(Date.now())
  const offset = paths.data?.clockOffset ?? 0
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(id)
  }, [])
  const aircraft = useMemo(() => airborneAt(paths.data?.flights ?? [], now + offset, { live: true }), [paths.data, now, offset])
  const airports = useMemo(() => {
    const all = new Map()
    for (const a of [...(network.data?.airports ?? []), ...(paths.data?.airports ?? [])]) all.set(a.iata, a)
    return [...all.values()]
  }, [network.data, paths.data])
  const next = aircraft[0]

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <ChartCard
        className="lg:col-span-2"
        title="In the air now"
        subtitle={
          aircraft.length
            ? `${aircraft.length} aircraft on our routes. Next to land: ${next.flight_number} at ${fmtTime(next.landing)}.`
            : 'No aircraft on our routes right now.'
        }
        legend={<MapLegend />}
      >
        <FlightGlobe
          compact height={300} airports={airports} home={network.data?.home ?? paths.data?.home}
          routes={network.data?.routes ?? []} aircraft={aircraft}
          label={`Flight globe, ${aircraft.length} aircraft in the air`}
        />
        <Link to="/map" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">Open the route map</Link>
      </ChartCard>
      <TableCard
        title="Flights in the air"
        subtitle="Next to land first."
        filename="in-the-air.csv"
        empty="No aircraft in the air right now."
        maxHeight="max-h-[340px]"
        columns={[
          { key: 'flight_number', label: 'Flight' },
          { label: 'Route', value: (f) => `${f.from} to ${f.to}` },
          { label: 'Flown', align: 'right', value: (f) => `${Math.round(f.progress * 100)}%` },
          { label: 'Lands', value: (f) => fmtTime(f.landing) },
          { key: 'airline', label: 'Airline' },
        ]}
        rows={aircraft}
      />
    </div>
  )
}
