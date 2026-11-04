import { MutationCache, QueryClient, type DefaultOptions } from '@tanstack/react-query';

export function refreshServerData(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ predicate: (query) => query.meta?.refresh !== 'manual' });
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
