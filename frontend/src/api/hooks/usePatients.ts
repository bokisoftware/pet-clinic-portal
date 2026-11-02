import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { CreatePatientInput } from '../types';
import { CLIENTS_KEY } from './useClients';

export const PATIENTS_KEY = ['patients'] as const;

export function usePatients(clinicId?: string, includeArchived = false, enabled = true) {
  return useQuery({
    queryKey: [...PATIENTS_KEY, clinicId ?? null, includeArchived],
    enabled,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/patients', {
          params: { query: { ...(clinicId ? { clinicId } : {}), includeArchived } },
        }),
      ),
  });
}

export function usePatient(petId: string | undefined, clinicId?: string) {
  return useQuery({
    queryKey: [...PATIENTS_KEY, petId, clinicId ?? null],
    enabled: petId !== undefined,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/patients/{id}', {
          params: { path: { id: petId ?? '' }, query: clinicId ? { clinicId } : {} },
        }),
      ),
  });
}

export function usePatientSynopsis(petId: string | undefined) {
  return useQuery({
    queryKey: [...PATIENTS_KEY, petId, 'synopsis'],
    enabled: petId !== undefined && petId !== '',
    staleTime: 5 * 60 * 1000,
    retry: 1,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/patients/{id}/synopsis', { params: { path: { id: petId ?? '' } } })),
  });
}

export function useCreatePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreatePatientInput) => unwrap(await api.POST('/api/v1/patients', { body })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PATIENTS_KEY }),
        queryClient.invalidateQueries({ queryKey: CLIENTS_KEY }),
      ]),
  });
}
