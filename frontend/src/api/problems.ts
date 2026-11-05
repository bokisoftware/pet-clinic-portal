import type { FieldError, ProblemDetails } from './generated';
import { zProblemDetails } from './generated/zod.gen';

export const SAVE_FAILED = 'Saving failed. Try again.';

export function isProblem(error: unknown): error is ProblemDetails {
  return zProblemDetails.safeParse(error).success;
}

export function errorMessage(error: unknown, fallback: string): string {
  return isProblem(error) ? error.detail : fallback;
}

export function fieldErrorsOf(error: unknown): FieldError[] {
  return isProblem(error) ? (error.errors ?? []) : [];
}
