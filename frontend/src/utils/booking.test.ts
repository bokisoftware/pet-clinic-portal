import { describe, expect, it } from 'vitest';
import { durationFrom, toAppointmentBody } from './booking';

describe('booking helpers', () => {
  it('accepts only the lengths the api offers and falls back to its default', () => {
    const meta = { ownerRecordKinds: [], appointmentDurations: [15, 30, 60], defaultAppointmentDuration: 30 };
    expect(durationFrom('15', meta)).toBe(15);
    expect(durationFrom('60', meta)).toBe(60);
    expect(durationFrom('45', meta)).toBe(30);
    expect(durationFrom(null, meta)).toBe(30);
  });

  it('builds the request body and trims the reason', () => {
    expect(
      toAppointmentBody({
        petId: 'p',
        vetUserId: 'v',
        date: '2026-03-05',
        durationMinutes: 30,
        startsAt: '2026-03-05T09:00:00Z',
        reason: ' Limping ',
      }),
    ).toEqual({
      petId: 'p',
      vetUserId: 'v',
      startsAt: '2026-03-05T09:00:00Z',
      durationMinutes: 30,
      reason: 'Limping',
    });
  });
});
