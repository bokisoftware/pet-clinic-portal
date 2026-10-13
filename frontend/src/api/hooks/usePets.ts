import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, unwrap } from '../client'
import type { CreatePetInput, UpdatePetInput } from '../types'

const KEY = ['pets'] as const

export function usePets() {
  return useQuery({ queryKey: KEY, queryFn: async () => unwrap(await api.GET('/api/v1/pets')) })
}

export function usePet(petId: string | undefined) {
  return useQuery({
    queryKey: [...KEY, petId],
    enabled: petId !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/pets/{id}', { params: { path: { id: petId ?? '' } } })),
  })
}

export function useCreatePet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreatePetInput) => unwrap(await api.POST('/api/v1/pets', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

export function useUpdatePet(petId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: UpdatePetInput) =>
      unwrap(await api.PATCH('/api/v1/pets/{id}', { params: { path: { id: petId } }, body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

export function useArchivePet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (petId: string) =>
      unwrap(await api.DELETE('/api/v1/pets/{id}', { params: { path: { id: petId } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}
