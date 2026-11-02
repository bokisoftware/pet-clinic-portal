import { useMutation } from '@tanstack/react-query';
import { getAccessToken, setSession } from '../../auth/store';
import { api, unwrap } from '../client';
import type { paths } from '../client.generated';

export type ProfilePatch = NonNullable<
  paths['/api/v1/me']['patch']['requestBody']
>['content']['application/json'];
export type PasswordChange = { currentPassword: string; newPassword: string };

export function useUpdateProfile() {
  return useMutation({
    mutationFn: async (body: ProfilePatch) => unwrap(await api.PATCH('/api/v1/me', { body })),
    onSuccess: (me) => {
      const token = getAccessToken();
      if (token) setSession(token, me);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (body: PasswordChange) => {
      const session = unwrap(await api.POST('/api/v1/me/password', { body }));
      setSession(session.accessToken, session.user);
    },
  });
}
