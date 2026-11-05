import { describe, expect, it } from 'vitest';
import { problemBody } from '../test-utils/problems';
import { ApiError } from './apiError';
import { readProblem } from './errorBodies';

describe('readProblem', () => {
  it('reads the problem details every service sends, field errors included', () => {
    const errors = [{ path: 'email', message: 'taken' }];
    const error = readProblem({ ...problemBody(409, 'Email taken', errors), code: 'CONFLICT' }, 409);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'Email taken', details: errors });
    expect(error.name).toBe('ApiError');
  });

  it('reads a problem without field errors', () => {
    expect(readProblem(problemBody(404, 'No such pet'), 404)).toMatchObject({
      status: 404,
      message: 'No such pet',
      details: [],
    });
  });

  it('falls back to the status for a body outside the contract', () => {
    expect(readProblem('boom', 500)).toMatchObject({
      code: 'UNKNOWN',
      message: 'Request failed with status 500',
    });
    expect(readProblem({ title: 'Not found' }, 404).code).toBe('UNKNOWN');
  });
});
