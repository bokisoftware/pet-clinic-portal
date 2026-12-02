import { describe, expect, it } from 'vitest';
import { describeTodayHours, todayKey } from './clinic';

const openingHours = {
  mon: { open: '08:00', close: '18:00' },
  tue: { open: '08:00', close: '18:00' },
  wed: { open: '08:00', close: '18:00' },
  thu: { open: '08:00', close: '18:00' },
  fri: { open: '08:00', close: '18:00' },
  sat: { open: '09:00', close: '13:00' },
  sun: null,
};

describe('clinic hours', () => {
  it('resolves the weekday in the clinic time zone', () => {
    const late = new Date('2026-10-17T23:30:00Z');
    expect(todayKey('UTC', late)).toBe('sat');
    expect(todayKey('Europe/Belgrade', late)).toBe('sun');
  });
  it('describes open and closed days', () => {
    const sat = new Date('2026-10-17T10:00:00Z');
    const sun = new Date('2026-10-18T10:00:00Z');
    expect(describeTodayHours({ openingHours, timezone: 'UTC' }, sat)).toBe('Open today until 13:00');
    expect(describeTodayHours({ openingHours, timezone: 'UTC' }, new Date('2026-10-17T07:00:00Z'))).toBe(
      'Opens today at 09:00',
    );
    expect(describeTodayHours({ openingHours, timezone: 'UTC' }, new Date('2026-10-17T20:00:00Z'))).toBe(
      'Closed now',
    );
    expect(describeTodayHours({ openingHours, timezone: 'UTC' }, sun)).toBe('Closed today');
  });
  it('falls back to the local weekday for an unknown zone', () => {
    expect(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']).toContain(todayKey('Nowhere/Land'));
  });
});
