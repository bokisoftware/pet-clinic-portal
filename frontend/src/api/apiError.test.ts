import { describe, expect, it } from 'vitest';
import { ApiError, errorMessage, fieldErrorsOf } from './apiError';

describe('ApiError helpers', () => {
  it('uses the api message and falls back for anything else', () => {
    expect(errorMessage(new ApiError(409, 'CONFLICT', 'Slug taken'), 'Saving failed')).toBe('Slug taken');
    expect(errorMessage(new Error('boom'), 'Saving failed')).toBe('Saving failed');
    expect(errorMessage(undefined, 'Saving failed')).toBe('Saving failed');
  });

  it('gives the field errors of an ApiError and none for anything else', () => {
    const details = [{ path: 'name', message: 'Required' }];
    expect(fieldErrorsOf(new ApiError(400, 'VALIDATION', 'bad', details))).toEqual(details);
    expect(fieldErrorsOf(new ApiError(403, 'FORBIDDEN', 'no'))).toEqual([]);
    expect(fieldErrorsOf(new Error('x'))).toEqual([]);
  });
});
