import { client as billing } from './generated/billing/client.gen';
import { client as campaigns } from './generated/campaigns/client.gen';
import { client as documents } from './generated/documents/client.gen';
import { client as insights } from './generated/insights/client.gen';
import { client as portal } from './generated/portal/client.gen';
import { refreshSession as requestRefresh } from './generated/portal/sdk.gen';
import { clearSession, getAccessToken, sessionGeneration, setSession } from '../auth/store';
import { AI_FALLBACK_HEADER, markAiFallback } from '../lib/aiFallback';
import type { ErrorResponse, FieldError } from './generated/portal';
import type { ProblemDetails, ValidationProblem } from './client.types';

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

export const SAVE_FAILED = 'Saving failed. Try again.';

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function fieldErrorsOf(err: unknown): FieldError[] {
  if (!(err instanceof ApiError) || !Array.isArray(err.details)) return [];
  return err.details.filter(
    (d): d is FieldError =>
      typeof d === 'object' && d !== null && 'path' in d && 'message' in d && typeof d.path === 'string',
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isErrorEnvelope(value: unknown): value is ErrorResponse {
  return isObject(value) && isObject(value['error']) && typeof value['error']['code'] === 'string';
}

function isValidationProblem(value: unknown): value is ValidationProblem {
  return isObject(value) && isObject(value['errors']);
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  return isObject(value) && (typeof value['title'] === 'string' || typeof value['detail'] === 'string');
}

export function toApiError(body: unknown, status: number): ApiError {
  if (isErrorEnvelope(body)) {
    return new ApiError(status, body.error.code, body.error.message, body.error.details);
  }
  if (isValidationProblem(body)) {
    const details = Object.entries(body.errors).flatMap(([path, messages]) =>
      (Array.isArray(messages) ? messages : []).map((message) => ({ path, message: String(message) })),
    );
    return new ApiError(
      status,
      'VALIDATION',
      details[0]?.message ?? body.title ?? 'The request is not valid.',
      details,
    );
  }
  if (isProblemDetails(body)) {
    return new ApiError(status, 'PROBLEM', body.detail ?? body.title ?? 'Request failed');
  }
  return new ApiError(status, 'UNKNOWN', `Request failed with status ${status}`);
}

const ORIGIN = window.location.origin;
const AUTH_PATH = '/api/v1/auth/';
const retryCopies = new WeakMap<Request, Request>();

let refreshInFlight: Promise<boolean> | null = null;

export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    const generation = sessionGeneration();
    try {
      const { data, response } = await requestRefresh({ throwOnError: false });
      if (response?.status !== 200 || !data) {
        clearSession();
        return false;
      }
      if (generation !== sessionGeneration()) return false;
      setSession(data.accessToken, data.user);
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

function withToken(request: Request): Request {
  const token = getAccessToken();
  if (token) request.headers.set('Authorization', `Bearer ${token}`);
  return request;
}

for (const service of [portal, billing, campaigns, insights, documents]) {
  service.setConfig({
    baseUrl: ORIGIN,
    credentials: 'same-origin',
    fetch: (request) => globalThis.fetch(request),
  });
  service.interceptors.request.use((request) => {
    withToken(request);
    if (!request.url.includes(AUTH_PATH)) retryCopies.set(request, request.clone());
    return request;
  });
  service.interceptors.response.use(async (response, request) => {
    if (response.headers.get(AI_FALLBACK_HEADER)) markAiFallback();
    const copy = retryCopies.get(request);
    retryCopies.delete(request);
    if (response.status !== 401 || !copy) return response;
    if (!(await refreshSession())) return response;
    return globalThis.fetch(withToken(new Request(copy)));
  });
  service.interceptors.error.use((error, response) =>
    response === undefined || response.ok ? error : toApiError(error, response.status),
  );
}
