import { HttpResponse } from 'msw';
import type { FieldError, ProblemDetails } from '../api/generated/portal';

export function problemBody(status: number, detail: string, errors?: FieldError[]): ProblemDetails {
  const body = { type: 'about:blank', title: 'Error', status, detail, code: 'ERROR' };
  return errors ? { ...body, errors } : body;
}

export function problem(status: number, detail: string, errors?: FieldError[]) {
  return HttpResponse.json(problemBody(status, detail, errors), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}
