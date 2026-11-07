import { describe, expect, it } from 'vitest';
import { invertedScale, labelEvery, linearScale, linePath, nearestIndex, niceMax, ticks } from './chartScale';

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

  it('maps a domain onto a band, centring a single point', () => {
    const x = linearScale({ from: 10, to: 20 }, { start: 40, size: 100 });
    expect(x(10)).toBe(40);
    expect(x(15)).toBe(90);
    expect(linearScale({ from: 5, to: 5 }, { start: 40, size: 100 })(5)).toBe(90);
    const y = invertedScale({ from: 0, to: 10 }, { start: 8, size: 100 });
    expect(y(10)).toBe(8);
    expect(y(0)).toBe(108);
  });

  it('finds the position nearest to the pointer', () => {
    expect(nearestIndex([10, 50, 90], 62)).toBe(1);
    expect(nearestIndex([10, 50, 90], 0)).toBe(0);
    expect(nearestIndex([], 5)).toBe(0);
  });
});
