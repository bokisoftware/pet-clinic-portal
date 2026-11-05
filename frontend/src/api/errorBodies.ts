import { ApiError } from './apiError';
import { zProblemDetails } from './generated/portal/zod.gen';

export function readProblem(body: unknown, status: number): ApiError {
  const parsed = zProblemDetails.safeParse(body);
  if (!parsed.success) return new ApiError(status, 'UNKNOWN', `Request failed with status ${status}`);
  const { code, detail, errors } = parsed.data;
  return new ApiError(status, code, detail, errors ?? []);
}
