import {
  matchQuery,
  MutationCache,
  QueryClient,
  type DefaultOptions,
  type QueryKey,
} from '@tanstack/react-query';
import '@tanstack/react-query';

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: { refresh?: 'manual' };
    mutationMeta: { refresh?: 'none' };
  }
}

export function refreshServerData(queryClient: QueryClient, keep: readonly QueryKey[] = []): Promise<void> {
  return queryClient.invalidateQueries({
    predicate: (query) =>
      query.meta?.refresh !== 'manual' && !keep.some((queryKey) => matchQuery({ queryKey }, query)),
  });
}

export function createQueryClient(defaultOptions: DefaultOptions): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    defaultOptions,
    mutationCache: new MutationCache({
      onSuccess: (_data, _variables, _context, mutation) =>
        mutation.meta?.refresh === 'none' ? undefined : refreshServerData(queryClient),
    }),
  });
  return queryClient;
}

export const MANUAL_REFRESH = { refresh: 'manual' } as const;
export const NO_REFRESH = { refresh: 'none' } as const;
