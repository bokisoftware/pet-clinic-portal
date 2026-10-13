import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './client.generated'
import { clearSession, getAccessToken, setSession } from '../auth/store'

// The single openapi-fetch instance (section 18.4). Components never import this; hooks in api/hooks/ do.
// Same-origin: /api is proxied by vite in dev and by nginx in the runtime image.

export type ApiErrorBody = { error: { code: string; message: string; details?: unknown } }

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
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
  )
}

/** Turns an openapi-fetch result into data or a thrown ApiError, so TanStack Query sees failures. */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || result.data === undefined) {
    const body = result.error
    if (isErrorBody(body)) {
      throw new ApiError(result.response.status, body.error.code, body.error.message, body.error.details)
    }
    throw new ApiError(
      result.response.status,
      'UNKNOWN',
      `Request failed with status ${result.response.status}`,
    )
  }
  return result.data
}

/** Field-level details from a ValidationError/ConflictError response, or an empty list. */
export function fieldErrorsOf(err: unknown): { path: string; message: string }[] {
  if (!(err instanceof ApiError) || !Array.isArray(err.details)) return []
  return err.details.filter(
    (d): d is { path: string; message: string } =>
      typeof d === 'object' && d !== null && 'path' in d && 'message' in d && typeof d.path === 'string',
  )
}

// Absolute origin: the browser's own, so Node's fetch (jsdom tests) accepts the URL too.
const ORIGIN = window.location.origin
const AUTH_PREFIX = '/api/v1/auth/'
const pendingClones = new Map<string, Request>()

type RefreshResponse = { accessToken: string; user: Parameters<typeof setSession>[1] }

let refreshInFlight: Promise<boolean> | null = null

/** Calls /auth/refresh once even when several requests fail at the same time. Returns true when a session exists. */
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= (async () => {
    try {
      const res = await fetch(`${ORIGIN}${AUTH_PREFIX}refresh`, {
        method: 'POST',
        credentials: 'same-origin',
      })
      if (!res.ok) {
        clearSession()
        return false
      }
      const body: RefreshResponse = await res.json()
      setSession(body.accessToken, body.user)
      return true
    } catch {
      clearSession()
      return false
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

const authMiddleware: Middleware = {
  onRequest({ request, id }) {
    const token = getAccessToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    if (!request.url.includes(AUTH_PREFIX)) pendingClones.set(id, request.clone())
    return request
  },
  async onResponse({ response, id, request }) {
    const clone = pendingClones.get(id)
    pendingClones.delete(id)
    if (response.status !== 401 || !clone || request.url.includes(AUTH_PREFIX)) return response
    // Expired access token: refresh once through the cookie and replay the original request.
    const refreshed = await refreshSession()
    if (!refreshed) return response
    const retry = new Request(clone)
    const token = getAccessToken()
    if (token) retry.headers.set('Authorization', `Bearer ${token}`)
    return fetch(retry)
  },
}

// fetch is resolved per call (not captured at module load) so test interceptors installed later still apply.
export const api = createClient<paths>({
  baseUrl: ORIGIN,
  credentials: 'same-origin',
  fetch: (request) => globalThis.fetch(request),
})
api.use(authMiddleware)
