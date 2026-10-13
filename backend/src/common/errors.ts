import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'

// Section 9. Services throw; controllers never catch; one handler maps to HTTP.

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = new.target.name
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found', details?: unknown) {
    super('NOT_FOUND', message, 404, details)
  }
}
export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: unknown) {
    super('VALIDATION_ERROR', message, 400, details)
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', details?: unknown) {
    super('UNAUTHORIZED', message, 401, details)
  }
}
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', details?: unknown) {
    super('FORBIDDEN', message, 403, details)
  }
}
export class ConflictError extends AppError {
  constructor(message = 'Conflict', details?: unknown) {
    super('CONFLICT', message, 409, details)
  }
}
export class RateLimitError extends AppError {
  constructor(message = 'Rate limit exceeded', details?: unknown) {
    super('RATE_LIMITED', message, 429, details)
  }
}
export class UpstreamError extends AppError {
  constructor(message = 'Upstream service failed', details?: unknown) {
    super('UPSTREAM_ERROR', message, 502, details)
  }
}

export type FieldError = { path: string; message: string }
export type ErrorBody = { error: { code: string; message: string; details?: FieldError[] } }

function isFieldError(value: unknown): value is FieldError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'path' in value &&
    'message' in value &&
    typeof value.path === 'string' &&
    typeof value.message === 'string'
  )
}

/**
 * Details on the wire are always `{ path, message }[]` (section 18.4 shows them per field). Service-thrown
 * arrays pass through; Fastify/AJV validation errors are mapped (instancePath → path); anything else is dropped.
 */
export function normalizeDetails(details: unknown): FieldError[] | undefined {
  if (!Array.isArray(details)) return undefined
  const out: FieldError[] = []
  for (const d of details) {
    if (isFieldError(d)) out.push(d)
    else if (typeof d === 'object' && d !== null && 'message' in d && typeof d.message === 'string') {
      const instancePath = 'instancePath' in d && typeof d.instancePath === 'string' ? d.instancePath : ''
      const params = 'params' in d && typeof d.params === 'object' && d.params !== null ? d.params : {}
      const missing =
        'missingProperty' in params && typeof params.missingProperty === 'string'
          ? `/${params.missingProperty}`
          : ''
      out.push({
        path: `${instancePath}${missing}`.replace(/^\//, '').replace(/\//g, '.'),
        message: d.message,
      })
    }
  }
  return out.length > 0 ? out : undefined
}

function body(code: string, message: string, details?: unknown): ErrorBody {
  const normalized = normalizeDetails(details)
  return normalized === undefined
    ? { error: { code, message } }
    : { error: { code, message, details: normalized } }
}

function isFastifyError(err: unknown): err is FastifyError {
  return typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
}

/** Maps AppError → its status; Fastify validation errors → 400; anything else → 500 with the message hidden. */
export function errorHandler(
  this: FastifyInstance,
  err: unknown,
  request: FastifyRequest,
  reply: FastifyReply,
): void {
  if (err instanceof AppError) {
    if (err.status >= 500) request.log.error({ err }, err.message)
    void reply.status(err.status).send(body(err.code, err.message, err.details))
    return
  }
  if (isFastifyError(err)) {
    if (err.code === 'FST_ERR_VALIDATION') {
      void reply.status(400).send(body('VALIDATION_ERROR', err.message, err.validation))
      return
    }
    if (err.code.startsWith('FST_JWT_') || err.statusCode === 401) {
      void reply.status(401).send(body('UNAUTHORIZED', 'Unauthorized'))
      return
    }
    if (err.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE' || err.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      void reply.status(400).send(body('VALIDATION_ERROR', err.message))
      return
    }
    if (err.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      void reply.status(413).send(body('PAYLOAD_TOO_LARGE', err.message))
      return
    }
  }
  if (isConstraintViolation(err)) {
    void reply.status(409).send(body('CONFLICT', 'The change conflicts with an existing record'))
    return
  }
  request.log.error({ err }, 'Unhandled error')
  void reply.status(500).send(body('INTERNAL_ERROR', 'Internal server error'))
}

/** Postgres unique (23505) and exclusion (23P01) violations, possibly wrapped by the query builder as `cause`. */
function isConstraintViolation(err: unknown): boolean {
  let cursor: unknown = err
  for (let depth = 0; depth < 4 && typeof cursor === 'object' && cursor !== null; depth++) {
    if ('code' in cursor && (cursor.code === '23505' || cursor.code === '23P01')) return true
    cursor = 'cause' in cursor ? cursor.cause : undefined
  }
  return false
}

/** 404 for unknown routes, in the same envelope. */
export function notFoundHandler(request: FastifyRequest, reply: FastifyReply): void {
  void reply.status(404).send(body('NOT_FOUND', `Route ${request.method} ${request.url} not found`))
}
