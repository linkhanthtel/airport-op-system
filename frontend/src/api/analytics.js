import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'

export function useAnalyticsSummary(days) {
  return useQuery({
    queryKey: ['analytics', 'summary', days],
    queryFn: () => api(`/analytics/summary?days=${days}`),
    placeholderData: keepPreviousData, // hold the previous render while a new range loads
    staleTime: 60_000,
  })
}

export function useAnalyticsToday() {
  return useQuery({ queryKey: ['analytics', 'today'], queryFn: () => api('/analytics/today'), staleTime: 30_000 })
}

/** Change from previous to current, or null when either side is missing. */
export const change = (cur, prev) => (cur === null || cur === undefined || prev === null || prev === undefined ? null : cur - prev)
export const pctChange = (cur, prev) => (prev ? ((cur - prev) / prev) * 100 : null)
