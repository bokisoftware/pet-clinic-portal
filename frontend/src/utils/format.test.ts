import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  dateIsoIn,
  formatCents,
  formatDate,
  formatDateTime,
  formatTime,
  nowLocalInput,
  todayIso,
  formatCalendar,
  formatCentsShort,
  formatCount,
  formatNumber,
} from './format';

describe('date formatting', () => {
  afterEach(() => vi.useRealTimers());

  it('formats instants in the given time zone', () => {
    const iso = '2026-03-05T23:30:00Z';
    expect(formatDateTime(iso, 'UTC')).toMatch(/Mar 5, 2026.*11:30/);
    expect(formatDateTime(iso, 'Europe/Belgrade')).toMatch(/Mar 6, 2026.*12:30/);
    expect(formatTime(iso, 'UTC')).toMatch(/11:30/);
    expect(formatDate('2026-03-05T12:00:00Z')).toMatch(/Mar 5, 2026/);
  });

  it('reads the calendar date of an instant in a zone', () => {
    expect(dateIsoIn('2026-03-05T23:30:00Z', 'UTC')).toBe('2026-03-05');
    expect(dateIsoIn('2026-03-05T23:30:00Z', 'Asia/Tokyo')).toBe('2026-03-06');
  });

  it('gives today and now in local wall-clock form', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 7, 9, 5));
    expect(todayIso()).toBe('2026-01-07');
    expect(nowLocalInput()).toBe('2026-01-07T09:05');
  });

  it("gives today's date in the clinic's time zone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-05T23:30:00Z'));
    expect(todayIso('UTC')).toBe('2026-03-05');
    expect(todayIso('Asia/Tokyo')).toBe('2026-03-06');
  });
});

describe('number formatting', () => {
  it('compacts counts from ten thousand', () => {
    expect(formatCount(9_999)).toBe('9,999');
    expect(formatCount(12_400)).toBe('12.4K');
    expect(formatNumber(1.236, 2)).toBe('1.24');
  });

  it('formats money exact, whole or compact', () => {
    expect(formatCentsShort(123_456, 'EUR')).toBe('€1,235');
    expect(formatCentsShort(2_500_000_00, 'USD')).toBe('$2.5M');
    expect(formatCents(1_234_500, 'EUR', 'compact')).toBe('€12.3K');
  });

  it('formats calendar dates without shifting the day', () => {
    expect(formatCalendar('2026-03-05', 'dayMonth')).toBe('Mar 5');
    expect(formatCalendar('2026-03-05', 'longMonthYear')).toBe('March 2026');
    expect(formatCalendar('2026-03-05', 'weekdayDayMonth')).toBe('Thu, Mar 5');
  });
});

describe('money formatting', () => {
  it('formats cents as currency', () => {
    expect(formatCents(123456, 'EUR')).toMatch(/1,234\.56/);
    expect(formatCents(0, 'USD')).toBe('$0.00');
  });
});
