import { useMutation, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../client';

export const PREP_STALE_MS = 24 * 60 * 60 * 1000;

export function useHomeCareDraft(appointmentId: string) {
  return useMutation({
    mutationFn: async () =>
      unwrap(
        await api.POST('/api/v1/appointments/{id}/home-care/draft', {
          params: { path: { id: appointmentId } },
        }),
      ),
  });
}

export function useVisitPrep(appointmentId: string | undefined) {
  return useQuery({
    queryKey: ['appointments', appointmentId, 'prep'],
    enabled: appointmentId !== undefined,
    staleTime: PREP_STALE_MS,
    retry: 1,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/appointments/{id}/prep', { params: { path: { id: appointmentId ?? '' } } }),
      ),
  });
}
