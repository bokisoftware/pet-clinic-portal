import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { PetSpecies } from '../types';

export function useMedicationSearch(query: string, species: PetSpecies | undefined) {
  const term = query.trim();
  return useQuery({
    queryKey: ['medications', term.toLowerCase(), species ?? null],
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 60 * 60 * 1000,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/medications', {
          params: { query: { q: term, ...(species ? { species } : {}) } },
        }),
      ),
  });
}
