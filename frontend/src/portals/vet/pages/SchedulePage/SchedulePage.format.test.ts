import { describe, expect, it } from 'vitest';
import { formatClock, formatHour } from './SchedulePage.helpers';

describe('calendar labels', () => {
  it('formats minutes since midnight as clock times and hour labels', () => {
    expect(formatClock(9 * 60 + 5)).toBe('9:05 AM');
    expect(formatClock(13 * 60 + 30)).toBe('1:30 PM');
    expect(formatHour(8 * 60)).toBe('8 AM');
    expect(formatHour(18 * 60)).toBe('6 PM');
  });
});
