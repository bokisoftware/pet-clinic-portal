import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, unwrap } from '../client'
import type { CreateRecordInput } from '../types'

export const recordsKey = (petId: string) => ['pets', petId, 'records'] as const

export function usePetRecords(petId: string | undefined, clinicId?: string) {
  return useQuery({
    queryKey: [...recordsKey(petId ?? ''), clinicId ?? null],
    enabled: petId !== undefined,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/pets/{id}/records', {
          params: { path: { id: petId ?? '' }, query: clinicId ? { clinicId } : {} },
        }),
      ),
  })
}

export function useCreateRecord(petId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateRecordInput) =>
      unwrap(await api.POST('/api/v1/pets/{id}/records', { params: { path: { id: petId } }, body })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: recordsKey(petId) }),
        queryClient.invalidateQueries({ queryKey: ['patients', petId, 'synopsis'] }),
      ]),
  })
}
