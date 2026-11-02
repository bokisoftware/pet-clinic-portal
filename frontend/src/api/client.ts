import createClient, { type Middleware } from 'openapi-fetch';
import type { paths } from './client.generated';
import { clearSession, getAccessToken, sessionGeneration, setSession } from '../auth/store';
import { AI_FALLBACK_HEADER, markAiFallback } from '../lib/aiFallback';

export type ApiErrorBody = { error: { code: string; message: string; details?: unknown } };

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof value.error === 'object' &&
    value.error !== null &&
    'code' in value.error
  );
}

type ProblemDetails = { title?: string; detail?: string; status?: number };

function isProblemDetails(value: unknown): value is ProblemDetails {
  return (
    typeof value === 'object' &&
    value !== null &&
    (('title' in value && typeof value.title === 'string') ||
      ('detail' in value && typeof value.detail === 'string'))
  );
}

export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || result.data === undefined) {
    const body = result.error;
    if (isErrorBody(body)) {
      throw new ApiError(result.response.status, body.error.code, body.error.message, body.error.details);
    }
    if (isProblemDetails(body)) {
      throw new ApiError(result.response.status, 'PROBLEM', body.detail ?? body.title ?? 'Request failed');
    }
    throw new ApiError(
      result.response.status,
      'UNKNOWN',
      `Request failed with status ${result.response.status}`,
    );
  }
  return result.data;
}

export const SAVE_FAILED = 'Saving failed. Try again.';

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function fieldErrorsOf(err: unknown): { path: string; message: string }[] {
  if (!(err instanceof ApiError) || !Array.isArray(err.details)) return [];
  return err.details.filter(
    (d): d is { path: string; message: string } =>
      typeof d === 'object' && d !== null && 'path' in d && 'message' in d && typeof d.path === 'string',
  );
}

const ORIGIN = window.location.origin;
const AUTH_PREFIX = '/api/v1/auth/';
const pendingClones = new Map<string, Request>();

type RefreshResponse = { accessToken: string; user: Parameters<typeof setSession>[1] };

let refreshInFlight: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    const generation = sessionGeneration();
    try {
      const res = await fetch(`${ORIGIN}${AUTH_PREFIX}refresh`, {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!res.ok || res.status === 204) {
        clearSession();
        return false;
      }
      const body: RefreshResponse = await res.json();
      if (generation !== sessionGeneration()) return false;
      setSession(body.accessToken, body.user);
      return true;
    } catch {
      clearSession();
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export const authMiddleware: Middleware = {
  onError({ id }) {
    pendingClones.delete(id);
  },
  onRequest({ request, id }) {
    const token = getAccessToken();
    if (token) request.headers.set('Authorization', `Bearer ${token}`);
    if (!request.url.includes(AUTH_PREFIX)) pendingClones.set(id, request.clone());
    return request;
  },
  async onResponse({ response, id, request }) {
    if (response.headers.get(AI_FALLBACK_HEADER)) markAiFallback();
    const clone = pendingClones.get(id);
    pendingClones.delete(id);
    if (response.status !== 401 || !clone || request.url.includes(AUTH_PREFIX)) return response;
    const refreshed = await refreshSession();
    if (!refreshed) return response;
    const retry = new Request(clone);
    const token = getAccessToken();
    if (token) retry.headers.set('Authorization', `Bearer ${token}`);
    return fetch(retry);
  },
};

export const api = createClient<paths>({
  baseUrl: ORIGIN,
  credentials: 'same-origin',
  fetch: (request) => globalThis.fetch(request),
});
api.use(authMiddleware);
