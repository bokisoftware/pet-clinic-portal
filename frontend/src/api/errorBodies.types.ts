import type { ApiError } from './apiError';
import type { zHttpValidationProblemDetails, zProblemDetails } from './generated/billing/zod.gen';
import type { zErrorBody } from './generated/insights/zod.gen';

export type ErrorReader = (body: unknown, status: number) => ApiError;

export type ServiceErrorSchema = typeof zErrorBody;

export type ProblemSchemas = {
  problem: typeof zProblemDetails;
  validationProblem: typeof zHttpValidationProblemDetails;
};
