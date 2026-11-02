import { useQuery } from '@tanstack/react-query';
import { insightsApi, type WeightTrend } from '../insights';
import { unwrap } from '../client';
import { recordsKey } from './useRecords';

export function useVetPatientWeightTrend(petId: string | undefined) {
  return useQuery({
    queryKey: [...recordsKey(petId ?? ''), 'weight-trend'],
    enabled: petId !== undefined && petId !== '',
    retry: 1,
    queryFn: async (): Promise<WeightTrend> =>
      unwrap(
        await insightsApi.GET('/api/insights/pets/{pet_id}/weight-trend', {
          params: { path: { pet_id: petId ?? '' } },
        }),
      ),
  });
}
