import type { FieldError } from './generated/portal';

export const SAVE_FAILED = 'Saving failed. Try again.';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function fieldErrorsOf(error: unknown): FieldError[] {
  return error instanceof ApiError ? error.details : [];
}
