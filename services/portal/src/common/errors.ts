import { STATUS_CODES } from 'node:http';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { PROBLEM_JSON } from '../schemas/common.schema.js';

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found', details?: unknown) {
    super('NOT_FOUND', message, 404, details);
  }
}
export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: unknown) {
    super('VALIDATION_ERROR', message, 400, details);
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', details?: unknown) {
    super('UNAUTHORIZED', message, 401, details);
  }
}
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', details?: unknown) {
    super('FORBIDDEN', message, 403, details);
  }
}
export class ConflictError extends AppError {
  constructor(message = 'Conflict', details?: unknown) {
    super('CONFLICT', message, 409, details);
  }
}
export class DemoSessionEndedError extends UnauthorizedError {
  constructor() {
    super('Your demo session has ended. Start a new one.');
  }
}
export class RateLimitError extends AppError {
  constructor(message = 'Rate limit exceeded', details?: unknown) {
    super('RATE_LIMITED', message, 429, details);
  }
}
export class BusyError extends AppError {
  constructor(message = 'Busy, try again shortly', details?: unknown) {
    super('BUSY', message, 503, details);
  }
}
export class UpstreamError extends AppError {
  constructor(message = 'Upstream service failed', details?: unknown) {
    super('UPSTREAM_ERROR', message, 502, details);
  }
}

export type FieldError = { path: string; message: string };
export type ProblemBody = {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  errors?: FieldError[];
};

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isFieldError(value: unknown): value is FieldError {
  return (
    typeof value === 'object' &&
    value !== null &&
    'path' in value &&
    'message' in value &&
    typeof value.path === 'string' &&
    typeof value.message === 'string'
  );
}

export function normalizeDetails(details: unknown): FieldError[] | undefined {
  if (!Array.isArray(details)) return undefined;
  const out: FieldError[] = [];
  for (const d of details) {
    if (isFieldError(d)) out.push(d);
    else if (typeof d === 'object' && d !== null && 'message' in d && typeof d.message === 'string') {
      const instancePath = 'instancePath' in d && typeof d.instancePath === 'string' ? d.instancePath : '';
      const params = 'params' in d && typeof d.params === 'object' && d.params !== null ? d.params : {};
      const missing =
        'missingProperty' in params && typeof params.missingProperty === 'string'
          ? `/${params.missingProperty}`
          : '';
      out.push({
        path: `${instancePath}${missing}`.replace(/^\//, '').replace(/\//g, '.'),
        message: d.message,
      });
    }
  }
  return out.length > 0 ? out : undefined;
}

function problem(status: number, code: string, detail: string, details?: unknown): ProblemBody {
  const errors = normalizeDetails(details);
  const body = { type: 'about:blank', title: STATUS_CODES[status] ?? 'Error', status, detail, code };
  return errors === undefined ? body : { ...body, errors };
}

function sendProblem(
  reply: FastifyReply,
  status: number,
  code: string,
  detail: string,
  details?: unknown,
): void {
  void reply
    .status(status)
    .type(PROBLEM_JSON)
    .send(problem(status, code, detail, details));
}

function isFastifyError(err: unknown): err is FastifyError {
  return typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string';
}

export type ServerErrorContext = { method: string; route: string; status: number; requestId: string };
export type ServerErrorReporter = (error: unknown, context: ServerErrorContext) => void;

const ignoreServerError: ServerErrorReporter = () => undefined;

function serverErrorContext(request: FastifyRequest, status: number): ServerErrorContext {
  return {
    method: request.method,
    route: request.routeOptions.url ?? 'unmatched',
    status,
    requestId: request.id,
  };
}

export function createErrorHandler(report: ServerErrorReporter = ignoreServerError) {
  return function handleError(
    this: FastifyInstance,
    err: unknown,
    request: FastifyRequest,
    reply: FastifyReply,
  ): void {
    respond(err, request, reply, report);
  };
}

export const errorHandler = createErrorHandler();

function respond(
  err: unknown,
  request: FastifyRequest,
  reply: FastifyReply,
  report: ServerErrorReporter,
): void {
  if (err instanceof AppError) {
    if (err.status >= 500 && !(err instanceof BusyError)) {
      request.log.error({ err }, err.message);
      report(err, serverErrorContext(request, err.status));
    }
    sendProblem(reply, err.status, err.code, err.message, err.details);
    return;
  }
  if (isFastifyError(err)) {
    if (err.code === 'FST_ERR_VALIDATION') {
      sendProblem(reply, 400, 'VALIDATION_ERROR', err.message, err.validation);
      return;
    }
    if (err.code.startsWith('FST_JWT_') || err.statusCode === 401) {
      sendProblem(reply, 401, 'UNAUTHORIZED', 'Unauthorized');
      return;
    }
    if (err.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE' || err.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      sendProblem(reply, 400, 'VALIDATION_ERROR', err.message);
      return;
    }
    if (err.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      sendProblem(reply, 413, 'PAYLOAD_TOO_LARGE', err.message);
      return;
    }
  }
  if (isConstraintViolation(err)) {
    sendProblem(reply, 409, 'CONFLICT', 'The change conflicts with an existing record');
    return;
  }
  request.log.error({ err }, 'Unhandled error');
  report(err, serverErrorContext(request, 500));
  sendProblem(reply, 500, 'INTERNAL_ERROR', 'Internal server error');
}

function isConstraintViolation(err: unknown): boolean {
  let cursor: unknown = err;
  for (let depth = 0; depth < 4 && typeof cursor === 'object' && cursor !== null; depth++) {
    if ('code' in cursor && (cursor.code === '23505' || cursor.code === '23P01')) return true;
    cursor = 'cause' in cursor ? cursor.cause : undefined;
  }
  return false;
}

export function notFoundHandler(request: FastifyRequest, reply: FastifyReply): void {
  sendProblem(reply, 404, 'NOT_FOUND', `Route ${request.method} ${request.url} not found`);
}
