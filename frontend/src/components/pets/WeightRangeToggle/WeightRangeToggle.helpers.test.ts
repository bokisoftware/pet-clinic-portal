import { describe, expect, it } from 'vitest';
import { rangeStart, withinRange } from './WeightRangeToggle.helpers';

const NOW = Date.parse('2026-11-28T00:00:00Z');
const points = ['2025-01-01', '2026-03-01', '2026-10-01'].map((day) => Date.parse(`${day}T00:00:00Z`));

describe('weight range', () => {
  it('keeps the points inside the chosen range', () => {
    const same = (time: number) => time;
    expect(withinRange(points, same, rangeStart('all', NOW))).toHaveLength(3);
    expect(withinRange(points, same, rangeStart('1y', NOW))).toHaveLength(2);
    expect(withinRange(points, same, rangeStart('6m', NOW))).toHaveLength(1);
  });

  it('still shows the latest weight when nothing falls inside the range', () => {
    expect(withinRange(points.slice(0, 1), (time) => time, rangeStart('6m', NOW))).toEqual(
      points.slice(0, 1),
    );
  });
});
