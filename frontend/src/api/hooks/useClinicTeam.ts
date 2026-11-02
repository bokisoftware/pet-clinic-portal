import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../client';

export const teamKey = (clinicId: string) => ['clinics', clinicId, 'team'] as const;

export function useClinicTeam(clinicId: string | undefined) {
  return useQuery({
    queryKey: teamKey(clinicId ?? ''),
    enabled: clinicId !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/clinics/{id}/team', { params: { path: { id: clinicId ?? '' } } })),
  });
}
