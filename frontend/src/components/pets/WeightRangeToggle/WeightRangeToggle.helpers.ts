import { RANGES } from './WeightRangeToggle.constants';
import type { WeightRange } from './WeightRangeToggle.types';

const DAY_MS = 24 * 60 * 60 * 1000;

export function rangeStart(range: WeightRange, now: number): number {
  const days = RANGES.find((option) => option.value === range)?.days ?? null;
  return days === null ? Number.NEGATIVE_INFINITY : now - days * DAY_MS;
}

export function withinRange<T>(points: T[], timeOf: (point: T) => number, start: number): T[] {
  const kept = points.filter((point) => timeOf(point) >= start);
  return kept.length > 0 ? kept : points.slice(-1);
}
