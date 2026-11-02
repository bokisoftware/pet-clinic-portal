import { describe, expect, it } from 'vitest';
import { describeAge, sexLabel } from './pets';

const now = new Date('2026-10-19T12:00:00Z');

describe('describeAge', () => {
  it('returns null without a date, for garbage and for the future', () => {
    expect(describeAge(null, now)).toBeNull();
    expect(describeAge('nope', now)).toBeNull();
    expect(describeAge('2027-01-01', now)).toBeNull();
  });
  it('uses weeks, months and years as the pet grows', () => {
    expect(describeAge('2026-10-15', now)).toBe('newborn');
    expect(describeAge('2026-09-20', now)).toBe('4 weeks');
    expect(describeAge('2026-07-01', now)).toBe('3 months');
    expect(describeAge('2025-10-20', now)).toBe('11 months');
    expect(describeAge('2025-10-19', now)).toBe('12 months');
    expect(describeAge('2024-10-19', now)).toBe('2 years');
    expect(describeAge('2021-03-04', now)).toBe('5 years');
  });
});

describe('sexLabel', () => {
  it('hides unknown', () => {
    expect(sexLabel('male')).toBe('Male');
    expect(sexLabel('female')).toBe('Female');
    expect(sexLabel('unknown')).toBeNull();
  });
});
