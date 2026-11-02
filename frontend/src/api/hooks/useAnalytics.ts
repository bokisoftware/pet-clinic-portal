import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '../client';

export function useAskAdmin() {
  return useMutation({
    mutationFn: async ({ question, clinicId }: { question: string; clinicId?: string }) =>
      unwrap(await api.POST('/api/v1/admin/ask', { body: clinicId ? { question, clinicId } : { question } })),
  });
}
