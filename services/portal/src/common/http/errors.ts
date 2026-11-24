import { STATUS_CODES } from 'node:http';
import type {
  FastifyError,
  FastifyInstance,
  FastifyReply,
  FastifyRequest,
  FastifySchemaValidationError,
} from 'fastify';

export const PROBLEM_JSON = 'application/problem+json';

export type FieldError = { path: string; message: string };
export type ProblemBody = {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: string;
  errors?: FieldError[];
};

export const AI_UNAVAILABLE = 'The AI is not available right now. Try again in a minute.';

export function aiNotWritten(thing: string): string {
  return `${thing} could not be written. Try again.`;
}

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fieldErrors: FieldError[] = [],
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found', fieldErrors: FieldError[] = []) {
    super('NOT_FOUND', message, 404, fieldErrors);
  }
}
export class ValidationError extends AppError {
  constructor(message = 'Check the fields and try again.', fieldErrors: FieldError[] = []) {
    super('VALIDATION_ERROR', message, 400, fieldErrors);
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized', fieldErrors: FieldError[] = []) {
    super('UNAUTHORIZED', message, 401, fieldErrors);
  }
}
export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden', fieldErrors: FieldError[] = []) {
    super('FORBIDDEN', message, 403, fieldErrors);
  }
}
export class ConflictError extends AppError {
  constructor(message = 'Conflict', fieldErrors: FieldError[] = []) {
    super('CONFLICT', message, 409, fieldErrors);
  }
}
export class DemoSessionEndedError extends UnauthorizedError {
  constructor() {
    super('Your demo session has ended. Start a new one.');
  }
}
export class RateLimitError extends AppError {
  constructor(message = 'Too many tries. Wait a minute and try again.') {
    super('RATE_LIMITED', message, 429);
  }
}
export class BusyError extends AppError {
  constructor(message = 'Too busy right now. Try again in a minute.') {
    super('BUSY', message, 503);
  }
}
export class UpstreamError extends AppError {
  constructor(
    message = 'This is not available right now. Try again in a minute.',
    public readonly context: Record<string, unknown> = {},
  ) {
    super('UPSTREAM_ERROR', message, 502);
  }
}

export function dottedPath(pointer: string): string {
  return pointer.replace(/^\//, '').replace(/\//g, '.');
}

export function ajvFieldErrors(validation: readonly FastifySchemaValidationError[]): FieldError[] {
  return validation.map((issue) => {
    const missing = issue.params['missingProperty'];
    const pointer = typeof missing === 'string' ? `${issue.instancePath}/${missing}` : issue.instancePath;
    return { path: dottedPath(pointer), message: issue.message ?? 'Not a valid value' };
  });
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function problem(status: number, code: string, detail: string, errors: FieldError[] = []): ProblemBody {
  const body = { type: 'about:blank', title: STATUS_CODES[status] ?? 'Error', status, detail, code };
  return errors.length > 0 ? { ...body, errors } : body;
}

type ProblemReply = { status: number; code: string; detail: string; errors?: FieldError[] };

function sendProblem(reply: FastifyReply, { status, code, detail, errors = [] }: ProblemReply): void {
  void reply
    .status(status)
    .type(PROBLEM_JSON)
    .send(problem(status, code, detail, errors));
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
    sendProblem(reply, { status: err.status, code: err.code, detail: err.message, errors: err.fieldErrors });
    return;
  }
  if (isFastifyError(err)) {
    if (err.code === 'FST_ERR_VALIDATION') {
      sendProblem(reply, {
        status: 400,
        code: 'VALIDATION_ERROR',
        detail: err.message,
        errors: ajvFieldErrors(err.validation ?? []),
      });
      return;
    }
    if (err.code.startsWith('FST_JWT_') || err.statusCode === 401) {
      sendProblem(reply, { status: 401, code: 'UNAUTHORIZED', detail: 'Unauthorized' });
      return;
    }
    if (err.code === 'FST_ERR_CTP_INVALID_MEDIA_TYPE' || err.code === 'FST_ERR_CTP_EMPTY_JSON_BODY') {
      sendProblem(reply, { status: 400, code: 'VALIDATION_ERROR', detail: err.message });
      return;
    }
    if (err.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      sendProblem(reply, { status: 413, code: 'PAYLOAD_TOO_LARGE', detail: err.message });
      return;
    }
  }
  if (isConstraintViolation(err)) {
    sendProblem(reply, {
      status: 409,
      code: 'CONFLICT',
      detail: 'The change conflicts with an existing record',
    });
    return;
  }
  request.log.error({ err }, 'Unhandled error');
  report(err, serverErrorContext(request, 500));
  sendProblem(reply, {
    status: 500,
    code: 'INTERNAL_ERROR',
    detail: 'This could not be finished. Try again.',
  });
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
  sendProblem(reply, {
    status: 404,
    code: 'NOT_FOUND',
    detail: `Route ${request.method} ${request.url} not found`,
  });
}
