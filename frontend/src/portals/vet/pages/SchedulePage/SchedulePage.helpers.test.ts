import { describe, expect, it } from 'vitest';
import type { Appointment } from '../../../../api/generated';
import { minutesIn } from '../../../../utils/format';
import { placeInLanes, toMinutes, visibleRange, weekdayOf } from './SchedulePage.helpers';

function appointment(id: string, startsAt: string, endsAt: string): Appointment {
  return { id, startsAt, endsAt } as Appointment;
}

describe('calendar layout', () => {
  it('reads wall-clock minutes in the clinic time zone', () => {
    expect(minutesIn('2026-11-02T08:00:00.000Z', 'Europe/Berlin')).toBe(9 * 60);
    expect(minutesIn('2026-11-02T14:30:00.000Z', 'America/New_York')).toBe(9 * 60 + 30);
  });

  it('puts overlapping visits side by side and keeps lone ones full width', () => {
    const placed = placeInLanes(
      [
        appointment('a', '2026-11-02T09:00:00Z', '2026-11-02T09:30:00Z'),
        appointment('b', '2026-11-02T09:15:00Z', '2026-11-02T09:45:00Z'),
        appointment('c', '2026-11-02T09:30:00Z', '2026-11-02T10:00:00Z'),
        appointment('d', '2026-11-02T11:00:00Z', '2026-11-02T11:30:00Z'),
      ],
      'UTC',
    );
    const byId = Object.fromEntries(placed.map((p) => [p.appointment.id, p]));
    expect(byId['a']).toMatchObject({ lane: 0, lanes: 2 });
    expect(byId['b']).toMatchObject({ lane: 1, lanes: 2 });
    expect(byId['c']).toMatchObject({ lane: 0, lanes: 2 });
    expect(byId['d']).toMatchObject({ lane: 0, lanes: 1 });
  });

  it('shows whole hours from the earliest opening to the latest closing, stretched for visits outside', () => {
    const hours = {
      mon: { open: '08:30', close: '17:00' },
      tue: { open: '09:00', close: '19:15' },
      wed: null,
      thu: null,
      fri: null,
      sat: null,
      sun: null,
    };
    expect(visibleRange(hours, ['2026-11-02', '2026-11-03'], [])).toEqual({ start: 8 * 60, end: 20 * 60 });
    const late = placeInLanes([appointment('x', '2026-11-04T20:00:00Z', '2026-11-04T20:30:00Z')], 'UTC');
    expect(visibleRange(hours, ['2026-11-04'], late)).toEqual({ start: 20 * 60, end: 21 * 60 });
    expect(visibleRange(undefined, ['2026-11-04'], [])).toEqual({ start: 8 * 60, end: 18 * 60 });
  });

  it('knows weekdays and clock strings', () => {
    expect(weekdayOf('2026-11-02')).toBe('mon');
    expect(weekdayOf('2026-11-08')).toBe('sun');
    expect(toMinutes('07:45')).toBe(465);
  });
});
