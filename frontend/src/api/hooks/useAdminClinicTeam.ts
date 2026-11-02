import { useQueries, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { paths } from '../client.generated';

export type TeamMember =
  paths['/api/v1/clinics/{id}/team']['get']['responses']['200']['content']['application/json'][number];

function teamKey(clinicId: string) {
  return ['clinics', clinicId, 'team'] as const;
}

async function fetchTeam(clinicId: string): Promise<TeamMember[]> {
  return unwrap(await api.GET('/api/v1/clinics/{id}/team', { params: { path: { id: clinicId } } }));
}

export function useAdminClinicTeam(clinicId: string | undefined) {
  return useQuery({
    queryKey: teamKey(clinicId ?? ''),
    enabled: Boolean(clinicId),
    queryFn: () => fetchTeam(clinicId ?? ''),
  });
}

export function useAdminActiveVetCounts(clinicIds: string[]): Map<string, number> {
  return useQueries({
    queries: clinicIds.map((id) => ({ queryKey: teamKey(id), queryFn: () => fetchTeam(id) })),
    combine: (results) => {
      const counts = new Map<string, number>();
      results.forEach((result, index) => {
        const id = clinicIds[index];
        if (id && result.data) counts.set(id, result.data.filter((member) => member.isActive).length);
      });
      return counts;
    },
  });
}
