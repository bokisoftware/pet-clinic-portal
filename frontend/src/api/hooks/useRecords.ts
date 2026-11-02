import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { CreateRecordInput } from '../types';
import { PATIENTS_KEY } from './usePatients';

export const recordsKey = (petId: string) => ['pets', petId, 'records'] as const;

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
  });
}

export function useCreateRecord(petId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateRecordInput) =>
      unwrap(await api.POST('/api/v1/pets/{id}/records', { params: { path: { id: petId } }, body })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: recordsKey(petId) }),
        queryClient.invalidateQueries({ queryKey: [...PATIENTS_KEY, petId, 'synopsis'] }),
      ]),
  });
}

export type NoteFormat = 'prose' | 'soap';

export async function refineNoteRequest(petId: string, notes: string, format: NoteFormat): Promise<string> {
  const result = unwrap(
    await api.POST('/api/v1/pets/{id}/notes/refine', {
      params: { path: { id: petId } },
      body: { notes, format },
    }),
  );
  return result.refined;
}

export const EXPLAINABLE_KINDS: ReadonlySet<string> = new Set([
  'lab',
  'imaging',
  'visit',
  'medication',
  'allergy',
  'vaccination',
]);

export function useRecordExplanation(petId: string, recordId: string | null) {
  return useQuery({
    queryKey: [...recordsKey(petId), 'explanation', recordId],
    enabled: recordId !== null,
    staleTime: Infinity,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/pets/{id}/records/{recordId}/explanation', {
          params: { path: { id: petId, recordId: recordId ?? '' } },
        }),
      ),
  });
}
