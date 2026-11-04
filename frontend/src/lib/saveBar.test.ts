import { describe, expect, it } from 'vitest';
import { dirtyIdsOf, sameIds } from './saveBar';
import type { SaveBarSection } from './saveBar.types';

function section(dirty: boolean): SaveBarSection {
  return { dirty, save: async () => true, discard: () => undefined };
}

describe('save bar bookkeeping', () => {
  it('lists only the dirty sections, sorted by id', () => {
    const sections = new Map([
      ['prices', section(true)],
      ['hours', section(false)],
      ['general', section(true)],
    ]);
    expect(dirtyIdsOf(sections)).toEqual(['general', 'prices']);
    expect(dirtyIdsOf(new Map())).toEqual([]);
  });

  it('compares id lists by order and length', () => {
    expect(sameIds(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameIds(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(sameIds(['a'], ['a', 'b'])).toBe(false);
    expect(sameIds([], [])).toBe(true);
  });
});
