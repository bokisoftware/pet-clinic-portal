import { describe, expect, it } from 'vitest';
import { problemBody } from '../test-utils/problems';
import { errorMessage, fieldErrorsOf, isProblem } from './problems';

describe('problem details', () => {
  it('recognises the problem body every service sends and nothing else', () => {
    expect(isProblem(problemBody(409, 'Slug taken'))).toBe(true);
    expect(isProblem({ title: 'Not found', status: 404 })).toBe(false);
    expect(isProblem(new Error('boom'))).toBe(false);
  });

  it('uses the detail and falls back for anything else', () => {
    expect(errorMessage(problemBody(409, 'Slug taken'), 'Saving failed')).toBe('Slug taken');
    expect(errorMessage(new Error('boom'), 'Saving failed')).toBe('Saving failed');
    expect(errorMessage(undefined, 'Saving failed')).toBe('Saving failed');
  });

  it('gives the field errors of a problem and none for anything else', () => {
    const errors = [{ path: 'name', message: 'Required' }];
    expect(fieldErrorsOf(problemBody(400, 'bad', errors))).toEqual(errors);
    expect(fieldErrorsOf(problemBody(403, 'no'))).toEqual([]);
    expect(fieldErrorsOf(new Error('x'))).toEqual([]);
  });
});
