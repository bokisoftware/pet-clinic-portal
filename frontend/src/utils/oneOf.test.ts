import { describe, expect, it } from 'vitest';
import { oneOf } from './oneOf';

describe('oneOf', () => {
  it('returns the value when it is one of the allowed ones', () => {
    expect(oneOf(['any', 'yes', 'no'], 'yes')).toBe('yes');
    expect(oneOf(['any', 'yes', 'no'], 'maybe')).toBeUndefined();
  });
});
