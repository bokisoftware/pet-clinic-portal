import type { CreateClientConfig } from './generated/client.gen';
import { authFetch } from './authFetch';

export const createClientConfig: CreateClientConfig = (config) => ({
  ...config,
  credentials: 'same-origin',
  fetch: authFetch,
});
