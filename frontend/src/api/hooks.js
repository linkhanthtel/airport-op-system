import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, toQuery } from './client'

/** GET /api/<resource>?params  — cached by resource + params. */
export function useList(resource, params = {}, options = {}) {
  return useQuery({
    queryKey: [resource, params],
    queryFn: () => api(`/${resource}${toQuery(params)}`),
    ...options,
  })
}

/**
 * Create / update / delete for a resource.
 * save({ id?, data }) -> POST when no id, PATCH otherwise.
 * Everything is invalidated on success because the dashboard and
 * cross-references (gates on flights, staff on incidents...) depend on it all.
 */
export function useResourceMutations(resource) {
  const qc = useQueryClient()
  const onSuccess = () => qc.invalidateQueries()

  const save = useMutation({
    mutationFn: ({ id, data }) =>
      id
        ? api(`/${resource}/${id}`, { method: 'PATCH', body: data })
        : api(`/${resource}`, { method: 'POST', body: data }),
    onSuccess,
  })
  const remove = useMutation({
    mutationFn: (id) => api(`/${resource}/${id}`, { method: 'DELETE' }),
    onSuccess,
  })
  return { save, remove }
}
