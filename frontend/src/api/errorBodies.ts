import { ApiError } from './apiError';
import { zErrorResponse } from './generated/portal/zod.gen';
import type { ErrorReader, ProblemSchemas, ServiceErrorSchema } from './errorBodies.types';

function unreadable(status: number): ApiError {
  return new ApiError(status, 'UNKNOWN', `Request failed with status ${status}`);
}

export const readPortalError: ErrorReader = (body, status) => {
  const parsed = zErrorResponse.safeParse(body);
  if (!parsed.success) return unreadable(status);
  const { code, message, details } = parsed.data.error;
  return new ApiError(status, code, message, details ?? []);
};

export function readServiceError(schema: ServiceErrorSchema): ErrorReader {
  return (body, status) => {
    const parsed = schema.safeParse(body);
    if (!parsed.success) return unreadable(status);
    return new ApiError(status, parsed.data.error.code, parsed.data.error.message);
  };
}

export function readProblem({ problem, validationProblem }: ProblemSchemas): ErrorReader {
  return (body, status) => {
    const validation = validationProblem.safeParse(body);
    if (validation.success && validation.data.errors) {
      const details = Object.entries(validation.data.errors).flatMap(([path, messages]) =>
        messages.map((message) => ({ path, message })),
      );
      const message = details[0]?.message ?? validation.data.title ?? 'The request is not valid.';
      return new ApiError(status, 'VALIDATION', message, details);
    }
    const parsed = problem.safeParse(body);
    if (!parsed.success) return unreadable(status);
    return new ApiError(status, 'PROBLEM', parsed.data.detail ?? parsed.data.title ?? 'Request failed');
  };
}
