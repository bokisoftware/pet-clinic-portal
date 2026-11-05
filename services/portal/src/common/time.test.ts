import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  parseDuration,
  toZonedParts,
  utcDateIso,
  zonedDateIso,
  zonedTimeHm,
  zonedTimeToUtc,
} from './time.js';

describe('time helpers', () => {
  it('parses durations', () => {
    expect(parseDuration('1h')).toBe(3_600_000);
    expect(parseDuration('7d')).toBe(7 * 86_400_000);
    expect(parseDuration('30m')).toBe(1_800_000);
    expect(() => parseDuration('soon')).toThrow();
  });

  it('converts a Berlin wall-clock time to UTC in summer and winter', () => {
    expect(zonedTimeToUtc('2026-07-01', '10:00', 'Europe/Berlin').toISOString()).toBe(
      '2026-07-01T08:00:00.000Z',
    );
    expect(zonedTimeToUtc('2026-01-15', '10:00', 'Europe/Berlin').toISOString()).toBe(
      '2026-01-15T09:00:00.000Z',
    );
  });

  it('converts a New York wall-clock time to UTC', () => {
    expect(zonedTimeToUtc('2026-07-01', '09:00', 'America/New_York').toISOString()).toBe(
      '2026-07-01T13:00:00.000Z',
    );
  });

  it('round-trips through zoned parts', () => {
    const d = zonedTimeToUtc('2026-03-29', '03:30', 'Europe/Berlin');
    const p = toZonedParts(d, 'Europe/Berlin');
    expect([p.year, p.month, p.day]).toEqual([2026, 3, 29]);
    expect(p.weekday).toBe('sun');
    expect(zonedDateIso(d, 'Europe/Berlin')).toBe('2026-03-29');
    expect(zonedTimeHm(d, 'Europe/Berlin')).toBe('03:30');
  });

  it('adds calendar days to an ISO date', () => {
    expect(addDaysIso('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('takes the UTC calendar day of an instant', () => {
    expect(utcDateIso(new Date('2026-06-15T23:59:59.999Z'))).toBe('2026-06-15');
    expect(utcDateIso(new Date('2026-06-16T00:30:00+02:00'))).toBe('2026-06-15');
  });
});
