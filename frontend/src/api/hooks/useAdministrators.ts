import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';

export const ADMINISTRATORS_KEY = ['admin', 'administrators'] as const;

export function useAdministrators() {
  return useQuery({
    queryKey: ADMINISTRATORS_KEY,
    queryFn: async () => unwrap(await api.GET('/api/v1/admin/administrators')),
  });
}

function useAdministratorMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ADMINISTRATORS_KEY }),
  });
}

export function useGrantAdministrator() {
  return useAdministratorMutation(async (email: string) =>
    unwrap(await api.POST('/api/v1/admin/administrators', { body: { email } })),
  );
}

export function useRevokeAdministrator() {
  return useAdministratorMutation(async (id: string) => {
    return unwrap(await api.DELETE('/api/v1/admin/administrators/{id}', { params: { path: { id } } }));
  });
}
