import type { Me } from '../api/generated/portal';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export type AuthState = {
  status: AuthStatus;
  accessToken: string | null;
  user: Me | null;
};
