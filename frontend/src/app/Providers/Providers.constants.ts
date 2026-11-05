import { createQueryClient } from '../../api/queryClient';

export const queryClient = createQueryClient({
  queries: { retry: 1, staleTime: 10_000, refetchOnWindowFocus: false },
});
