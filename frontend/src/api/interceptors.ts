import { getAccessToken } from '../auth/store';
import { AI_FALLBACK_HEADER, markAiFallback } from '../lib/aiFallback';
import type { ApiError } from './apiError';
import { refreshSession } from './refreshSession';

const AUTH_PATH = '/api/v1/auth/';
const retryCopies = new WeakMap<Request, Request>();

function withToken(request: Request): Request {
  const token = getAccessToken();
  if (token) request.headers.set('Authorization', `Bearer ${token}`);
  return request;
}

export function sendToken(request: Request): Request {
  withToken(request);
  if (!request.url.includes(AUTH_PATH)) retryCopies.set(request, request.clone());
  return request;
}

export async function retryAfterRefresh(response: Response, request: Request): Promise<Response> {
  if (response.headers.get(AI_FALLBACK_HEADER)) markAiFallback();
  const copy = retryCopies.get(request);
  retryCopies.delete(request);
  if (response.status !== 401 || !copy) return response;
  if (!(await refreshSession())) return response;
  return globalThis.fetch(withToken(new Request(copy)));
}

export function readErrorsWith(readError: (body: unknown, status: number) => ApiError) {
  return (error: unknown, response: Response | undefined): unknown =>
    response === undefined || response.ok ? error : readError(error, response.status);
}
