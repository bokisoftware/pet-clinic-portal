import { describe, expect, it } from 'vitest';
import { toShortId, toUuid } from './ids';

describe('ids', () => {
  it('round-trips a UUID through a short id', () => {
    const uuid = '00000000-0000-4000-8000-000400000002';
    const short = toShortId(uuid);
    expect(short).not.toContain('-');
    expect(short.length).toBeLessThan(16);
    expect(toUuid(short)).toBe(uuid);
  });

  it('leaves UUIDs and garbage untouched when decoding', () => {
    const uuid = '0f1e2d3c-4b5a-4978-8a9b-0c1d2e3f4a5b';
    expect(toUuid(uuid)).toBe(uuid);
    expect(toUuid('not-an-id')).toBe('not-an-id');
    expect(toUuid('')).toBe('');
    expect(toShortId('not-an-id')).toBe('not-an-id');
  });
});
