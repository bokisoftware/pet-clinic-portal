import { useQuery } from '@tanstack/react-query';
import { unwrap } from '../client';
import { insightsApi, type AppointmentRisk } from '../insights';

export function useNoShowRisk(appointmentIds: string[]) {
  const ids = [...new Set(appointmentIds)].sort();
  return useQuery({
    queryKey: ['insights', 'risk', ids],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<Map<string, AppointmentRisk>> => {
      const risks = unwrap(
        await insightsApi.GET('/api/insights/appointments/risk', {
          params: { query: { ids: ids.join(',') } },
        }),
      );
      return new Map(risks.map((risk) => [risk.appointmentId, risk]));
    },
  });
}
