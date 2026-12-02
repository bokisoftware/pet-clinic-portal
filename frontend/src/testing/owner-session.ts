import type { Me } from '../api/generated';

export function authResult(user: Me) {
  return { accessToken: `token-${user.id}`, user };
}
