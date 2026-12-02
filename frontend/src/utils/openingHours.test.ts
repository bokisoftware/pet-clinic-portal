import { describe, expect, it } from 'vitest';
import {
  hoursField,
  hoursValuesOf,
  OPENING_HOURS_FORM,
  toOpeningHours,
  WEEKDAYS_NINE_TO_FIVE,
} from './openingHours';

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

describe('opening hours validation', () => {
  it('refuses a day that closes before it opens and names its closing field', () => {
    const values = { ...WEEKDAYS_NINE_TO_FIVE, tue: { open: true, from: '18:00', to: '09:00' } };
    const issues = OPENING_HOURS_FORM.safeParse(toOpeningHours(values)).error?.issues ?? [];
    expect(issues.map((issue) => [hoursField('hours.')(issue.path), issue.message])).toEqual([
      ['hours.tue.to', 'Closes before it opens'],
    ]);
    expect(hoursField('')(['mon', 'open'])).toBe('mon.from');
    expect(hoursField('')(['someday', 'open'])).toBeUndefined();
  });
});
