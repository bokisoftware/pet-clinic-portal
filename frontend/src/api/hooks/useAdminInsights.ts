import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, unwrap } from '../client';
import { insightsApi } from '../insights';

async function orNullWhenUnknown<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function useAdminDemandForecast(clinicId: string) {
  return useQuery({
    queryKey: ['admin', 'insights', clinicId, 'forecast'],
    queryFn: () =>
      orNullWhenUnknown(async () =>
        unwrap(
          await insightsApi.GET('/api/insights/clinics/{clinic_id}/forecast', {
            params: { path: { clinic_id: clinicId } },
          }),
        ),
      ),
  });
}

export function useAdminNoShowStats(clinicId: string) {
  return useQuery({
    queryKey: ['admin', 'insights', clinicId, 'no-show-stats'],
    queryFn: () =>
      orNullWhenUnknown(async () =>
        unwrap(
          await insightsApi.GET('/api/insights/clinics/{clinic_id}/no-show-stats', {
            params: { path: { clinic_id: clinicId } },
          }),
        ),
      ),
  });
}

export function useAdminRetention(clinicId: string) {
  return useQuery({
    queryKey: ['admin', 'insights', clinicId, 'retention'],
    queryFn: () =>
      orNullWhenUnknown(async () =>
        unwrap(
          await insightsApi.GET('/api/insights/clinics/{clinic_id}/retention', {
            params: { path: { clinic_id: clinicId } },
          }),
        ),
      ),
  });
}

export function useClinicBriefing(clinicId: string) {
  const queryClient = useQueryClient();
  const key = ['admin', 'briefing', clinicId];
  const query = useQuery({
    queryKey: key,
    staleTime: 10 * 60 * 1000,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/admin/clinics/{id}/briefing', { params: { path: { id: clinicId } } })),
  });
  const refresh = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.GET('/api/v1/admin/clinics/{id}/briefing', {
          params: { path: { id: clinicId }, query: { refresh: true } },
        }),
      ),
    onSuccess: (briefing) => queryClient.setQueryData(key, briefing),
  });
  return { query, refresh };
}
