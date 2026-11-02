import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { AnalyticsPeriod } from '../types';

export function useAskAdmin() {
  return useMutation({
    mutationFn: async ({ question, clinicId }: { question: string; clinicId?: string }) =>
      unwrap(await api.POST('/api/v1/admin/ask', { body: clinicId ? { question, clinicId } : { question } })),
  });
}

function scopeQuery(clinicId: string | undefined, period: AnalyticsPeriod) {
  return clinicId ? { clinicId, period } : { period };
}

export function useAnalyticsDashboard(clinicId: string | undefined, period: AnalyticsPeriod, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['admin', 'analytics', 'dashboard', clinicId ?? 'all', period],
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/admin/analytics/dashboard', {
          params: { query: scopeQuery(clinicId, period) },
        }),
      ),
  });
}

export function useAnalyticsInsights(clinicId: string | undefined, period: AnalyticsPeriod, enabled = true) {
  const queryClient = useQueryClient();
  const key = ['admin', 'analytics', 'insights', clinicId ?? 'all', period];
  const query = useQuery({
    queryKey: key,
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: false,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/admin/analytics/insights', {
          params: { query: scopeQuery(clinicId, period) },
        }),
      ),
  });
  const regenerate = useMutation({
    mutationFn: async () =>
      unwrap(
        await api.GET('/api/v1/admin/analytics/insights', {
          params: { query: { ...scopeQuery(clinicId, period), refresh: true } },
        }),
      ),
    onSuccess: (insights) => queryClient.setQueryData(key, insights),
  });
  return { query, regenerate };
}
