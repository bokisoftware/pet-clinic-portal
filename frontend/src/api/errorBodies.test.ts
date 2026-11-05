import { describe, expect, it } from 'vitest';
import { zHttpValidationProblemDetails, zProblemDetails } from './generated/billing/zod.gen';
import { zErrorBody } from './generated/insights/zod.gen';
import { ApiError } from './apiError';
import { readPortalError, readProblem, readServiceError } from './errorBodies';

describe('readPortalError and readServiceError', () => {
  it('reads the api error body with its field details', () => {
    const details = [{ path: 'email', message: 'taken' }];
    const error = readPortalError({ error: { code: 'CONFLICT', message: 'Email taken', details } }, 409);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'Email taken', details });
    expect(error.name).toBe('ApiError');
  });

  it('reads the Python services error body, which has no field details', () => {
    const error = readServiceError(zErrorBody)({ error: { code: 'NOT_FOUND', message: 'No such pet' } }, 404);
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'No such pet', details: [] });
  });

  it('falls back to the status for a body outside the contract', () => {
    expect(readPortalError('boom', 500)).toMatchObject({
      code: 'UNKNOWN',
      message: 'Request failed with status 500',
    });
    expect(readPortalError({ error: null }, 500).code).toBe('UNKNOWN');
  });
});

const readBillingProblem = readProblem({
  problem: zProblemDetails,
  validationProblem: zHttpValidationProblemDetails,
});

describe('readProblem', () => {
  it('turns a validation problem into field errors', () => {
    const error = readBillingProblem({ title: 'Invalid', errors: { Name: ['Required'] } }, 400);
    expect(error).toMatchObject({
      code: 'VALIDATION',
      message: 'Required',
      details: [{ path: 'Name', message: 'Required' }],
    });
  });

  it('prefers the detail of a problem over its title', () => {
    expect(readBillingProblem({ title: 'Payment', detail: 'Card declined' }, 402).message).toBe(
      'Card declined',
    );
    expect(readBillingProblem({ title: 'Not found' }, 404)).toMatchObject({
      status: 404,
      code: 'PROBLEM',
      message: 'Not found',
    });
  });

  it('falls back to the status for a body outside the contract', () => {
    expect(readBillingProblem(42, 502).code).toBe('UNKNOWN');
  });
});
