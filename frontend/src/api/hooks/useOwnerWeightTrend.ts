import { useQuery } from '@tanstack/react-query';
import { insightsApi, type WeightTrend } from '../insights';

export function useOwnerWeightTrend(petId: string) {
  return useQuery({
    queryKey: ['owner-weight-trend', petId],
    retry: false,
    queryFn: async (): Promise<WeightTrend | null> => {
      const result = await insightsApi.GET('/api/insights/pets/{pet_id}/weight-trend', {
        params: { path: { pet_id: petId } },
      });
      return result.response.ok && result.data ? result.data : null;
    },
  });
}
