import { describe, expect, it } from 'vitest';
import { labelEvery, linePath, niceMax, ticks } from './chartScale';

describe('chart scale', () => {
  it('rounds a maximum up to a readable step', () => {
    expect(niceMax(7)).toBe(10);
    expect(niceMax(2.38)).toBe(2.5);
    expect(niceMax(441500)).toBe(500000);
    expect(niceMax(0)).toBe(1);
  });

  it('splits the range into even ticks', () => {
    expect(ticks(10)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(ticks(500000)).toEqual([0, 100000, 200000, 300000, 400000, 500000]);
    expect(ticks(0.2).map((t) => Math.round(t * 100))).toEqual([0, 5, 10, 15, 20]);
  });

  it('thins labels so they do not collide', () => {
    expect(labelEvery(84, 600)).toBe(7);
    expect(labelEvery(7, 600)).toBe(1);
  });

  it('draws a path through points', () => {
    expect(
      linePath([
        { x: 0, y: 1 },
        { x: 2, y: 3 },
      ]),
    ).toBe('M0.0,1.0 L2.0,3.0');
  });
});

describe('chart scale edge cases', () => {
  it('handles invalid maxima, awkward tick ranges and zero widths', () => {
    expect(niceMax(Number.NaN)).toBe(1);
    expect(niceMax(-3)).toBe(1);
    expect(ticks(7)).toHaveLength(5);
    expect(labelEvery(0, 100)).toBe(1);
    expect(labelEvery(10, 0)).toBe(1);
  });
});
