import { useQueries } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { RecordItem } from '../types';
import { recordsKey } from './useRecords';

export function useOwnerPetsRecords(petIds: string[]) {
  return useQueries({
    queries: petIds.map((petId) => ({
      queryKey: [...recordsKey(petId), null],
      queryFn: async () =>
        unwrap(await api.GET('/api/v1/pets/{id}/records', { params: { path: { id: petId }, query: {} } })),
    })),
    combine: (results) => ({
      records: results.flatMap((result) => result.data ?? []) as RecordItem[],
      isPending: results.some((result) => result.isPending),
      isError: results.some((result) => result.isError),
      refetch: () => results.forEach((result) => void result.refetch()),
    }),
  });
}
