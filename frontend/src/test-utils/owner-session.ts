import type { Me } from '../api/types';

export function authResult(user: Me) {
  return { accessToken: `token-${user.id}`, user };
}
