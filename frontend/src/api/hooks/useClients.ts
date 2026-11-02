import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { CreateClientInput } from '../types';

export const CLIENTS_KEY = ['clients'] as const;

export function useClients(enabled = true) {
  return useQuery({
    queryKey: CLIENTS_KEY,
    enabled,
    queryFn: async () => unwrap(await api.GET('/api/v1/clients')),
  });
}

export function useCreateClient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateClientInput) => unwrap(await api.POST('/api/v1/clients', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CLIENTS_KEY }),
  });
}

export function useClientInvite() {
  return useMutation({
    mutationFn: async (ownerId: string) =>
      unwrap(await api.POST('/api/v1/clients/{id}/invite', { params: { path: { id: ownerId } } })),
  });
}
