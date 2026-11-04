import type { Me } from '../api/generated/portal';

export function authResult(user: Me) {
  return { accessToken: `token-${user.id}`, user };
}
