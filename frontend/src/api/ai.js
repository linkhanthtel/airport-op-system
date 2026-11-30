import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'

export function useAIStatus() {
  return useQuery({ queryKey: ['ai', 'status'], queryFn: () => api('/ai/status'), staleTime: Infinity })
}

export function useTriage() {
  return useMutation({
    mutationFn: ({ title, description }) =>
      api('/ai/incidents/triage', { method: 'POST', body: { title, description: description || null } }),
  })
}

export function useOpsBrief() {
  return useMutation({ mutationFn: () => api('/ai/ops-brief', { method: 'POST' }) })
}
