import type { OpeningHours } from '../api/generated';
import type { Day, HoursValue, HoursValues } from './openingHours.types';

export const DAYS: readonly Day[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const DAY_LABEL: Record<Day, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

const OPEN: HoursValue = { open: true, from: '09:00', to: '17:00' };
const CLOSED: HoursValue = { open: false, from: '09:00', to: '17:00' };

export const WEEKDAYS_NINE_TO_FIVE: HoursValues = {
  mon: OPEN,
  tue: OPEN,
  wed: OPEN,
  thu: OPEN,
  fri: OPEN,
  sat: { open: false, from: '09:00', to: '13:00' },
  sun: { open: false, from: '09:00', to: '13:00' },
};

function valueOf(span: OpeningHours[Day]): HoursValue {
  return span ? { open: true, from: span.open, to: span.close } : CLOSED;
}

function spanOf(value: HoursValue): OpeningHours[Day] {
  return value.open ? { open: value.from, close: value.to } : null;
}

export function hoursValuesOf(hours: OpeningHours): HoursValues {
  return {
    mon: valueOf(hours.mon),
    tue: valueOf(hours.tue),
    wed: valueOf(hours.wed),
    thu: valueOf(hours.thu),
    fri: valueOf(hours.fri),
    sat: valueOf(hours.sat),
    sun: valueOf(hours.sun),
  };
}

export function toOpeningHours(values: HoursValues): OpeningHours {
  return {
    mon: spanOf(values.mon),
    tue: spanOf(values.tue),
    wed: spanOf(values.wed),
    thu: spanOf(values.thu),
    fri: spanOf(values.fri),
    sat: spanOf(values.sat),
    sun: spanOf(values.sun),
  };
}
