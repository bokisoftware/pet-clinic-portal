import { getAccessToken } from '../auth/store';
import { AI_FALLBACK_HEADER, markAiFallback } from '../lib/aiFallback';
import { refreshSession } from './refreshSession';

const AUTH_PATH = '/api/v1/auth/';

function withToken(request: Request): Request {
  const token = getAccessToken();
  if (token) request.headers.set('Authorization', `Bearer ${token}`);
  return request;
}

export async function authFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const retry = request.url.includes(AUTH_PATH) ? null : request.clone();
  const response = await globalThis.fetch(withToken(request));
  if (response.headers.get(AI_FALLBACK_HEADER)) markAiFallback();
  if (response.status !== 401 || !retry) return response;
  if (!(await refreshSession())) return response;
  return globalThis.fetch(withToken(retry));
}
