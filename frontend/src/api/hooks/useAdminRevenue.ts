import { useQuery } from '@tanstack/react-query';
import { billingApi } from '../billing';
import { unwrap } from '../client';

export function useAdminRevenue(clinicId: string) {
  return useQuery({
    queryKey: ['admin', 'revenue', clinicId],
    queryFn: async () =>
      unwrap(await billingApi.GET('/api/billing/summary', { params: { query: { clinicId } } })),
  });
}
