import type { QueryClient } from '@tanstack/react-query';
import { createQueryClient } from '../api/queryClient';

export function createTestQueryClient(): QueryClient {
  return createQueryClient({ queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } });
}
