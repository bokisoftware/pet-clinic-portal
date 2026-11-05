import { describe, expect, it } from 'vitest';
import { hoursValuesOf, toOpeningHours, WEEKDAYS_NINE_TO_FIVE } from './openingHours';

describe('opening hours in forms', () => {
  it('round-trips: closed days become null, open days keep their times', () => {
    const hours = {
      mon: { open: '08:00', close: '18:00' },
      tue: null,
      wed: null,
      thu: null,
      fri: null,
      sat: { open: '09:00', close: '13:00' },
      sun: null,
    };
    const values = hoursValuesOf(hours);
    expect(values.mon).toEqual({ open: true, from: '08:00', to: '18:00' });
    expect(values.tue.open).toBe(false);
    expect(toOpeningHours(values)).toEqual(hours);
  });

  it('defaults to weekdays 09:00–17:00', () => {
    const hours = toOpeningHours(WEEKDAYS_NINE_TO_FIVE);
    expect(hours.fri).toEqual({ open: '09:00', close: '17:00' });
    expect(hours.sun).toBeNull();
  });
});
