import { describe, expect, it } from 'vitest';
import { ANIMALS } from './LandingArt.constants';
import { nextIndex } from './LandingArt.helpers';

describe('nextIndex', () => {
  it('never returns the animal shown last, whatever the roll', () => {
    for (let last = 0; last < ANIMALS.length; last += 1)
      for (const roll of [0, 0.2, 0.5, 0.8, 0.999]) expect(nextIndex(last, roll)).not.toBe(last);
  });

  it('can return any animal when none was shown before', () => {
    const seen = new Set(ANIMALS.map((_, index) => nextIndex(-1, index / ANIMALS.length)));
    expect(seen.size).toBe(ANIMALS.length);
  });
});
