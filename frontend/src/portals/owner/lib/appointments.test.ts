import { describe, expect, it } from 'vitest';
import type { Appointment } from '../../../api/generated/portal';
import { canOwnerCancel, isUpcoming, pastAppointments, upcomingAppointments } from './appointments';

const NOW = Date.parse('2026-10-31T12:00:00Z');

function appointment(id: string, startsAt: string, status: Appointment['status']): Appointment {
  const ends = new Date(Date.parse(startsAt) + 30 * 60 * 1000).toISOString();
  return { id, startsAt, endsAt: ends, status } as Appointment;
}

describe('owner appointment rules', () => {
  it('splits open future visits from the rest and orders them', () => {
    const list = [
      appointment('late', '2026-11-20T09:00:00Z', 'confirmed'),
      appointment('soon', '2026-11-02T09:00:00Z', 'requested'),
      appointment('done', '2026-10-01T09:00:00Z', 'completed'),
      appointment('dropped', '2026-11-05T09:00:00Z', 'cancelled'),
      appointment('older', '2026-09-01T09:00:00Z', 'completed'),
    ];
    expect(upcomingAppointments(list, NOW).map((a) => a.id)).toEqual(['soon', 'late']);
    expect(pastAppointments(list, NOW).map((a) => a.id)).toEqual(['dropped', 'done', 'older']);
  });

  it('allows cancelling only open visits more than two hours away', () => {
    expect(canOwnerCancel(appointment('a', '2026-10-31T15:00:00Z', 'requested'), NOW)).toBe(true);
    expect(canOwnerCancel(appointment('b', '2026-10-31T13:30:00Z', 'confirmed'), NOW)).toBe(false);
    expect(canOwnerCancel(appointment('c', '2026-11-03T13:30:00Z', 'completed'), NOW)).toBe(false);
    expect(isUpcoming(appointment('d', '2026-10-31T11:50:00Z', 'confirmed'), NOW)).toBe(true);
  });
});
