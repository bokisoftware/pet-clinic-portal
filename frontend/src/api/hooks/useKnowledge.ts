import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { CreateArticleInput } from '../types';

export const KNOWLEDGE_KEY = ['admin', 'knowledge'] as const;

export function useKnowledgeArticles() {
  return useQuery({
    queryKey: KNOWLEDGE_KEY,
    queryFn: async () => unwrap(await api.GET('/api/v1/admin/knowledge')),
  });
}

export function useCreateArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateArticleInput) =>
      unwrap(await api.POST('/api/v1/admin/knowledge', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KNOWLEDGE_KEY }),
  });
}

export function useUpdateArticle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: Partial<CreateArticleInput> }) =>
      unwrap(await api.PATCH('/api/v1/admin/knowledge/{id}', { params: { path: { id } }, body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KNOWLEDGE_KEY }),
  });
}

export function useDraftArticle() {
  return useMutation({
    mutationFn: async (input: { title: string; species: string[] }) =>
      unwrap(await api.POST('/api/v1/admin/knowledge/draft', { body: input })),
  });
}
