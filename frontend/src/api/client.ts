import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './client.generated'
import { getAccessToken } from '../auth/store'

// The single openapi-fetch instance (section 18.4). Components never import this; hooks in api/hooks/ do.
// Same-origin: /api is proxied by vite in dev and by nginx in the runtime image.

const authMiddleware: Middleware = {
  onRequest({ request }) {
    const token = getAccessToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
}

export const api = createClient<paths>({ baseUrl: '/', credentials: 'same-origin' })
api.use(authMiddleware)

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
