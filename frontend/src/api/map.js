import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'

// Keys start with "flights" so live flight changes refresh the map too.
export function useRouteNetwork(days) {
  return useQuery({
    queryKey: ['flights', 'map-network', days],
    queryFn: () => api(`/map/network?days=${days}`),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

export function useFlightPaths() {
  return useQuery({
    queryKey: ['flights', 'map-paths'],
    queryFn: async () => {
      const data = await api('/map/flights')
      // Offset between the server clock and this device, so "now" matches the server.
      return { ...data, clockOffset: new Date(data.now).getTime() - Date.now() }
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}
