import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '../client';

export function useStructureVisitNotes(petId: string) {
  return useMutation({
    mutationFn: async (rawNotes: string) =>
      unwrap(
        await api.POST('/api/v1/pets/{id}/visit-notes/structure', {
          params: { path: { id: petId } },
          body: { rawNotes },
        }),
      ),
  });
}
