import type { OpeningHours } from '../api/generated';
import { zOpeningHours } from '../api/generated/zod.gen';
import '../lib/zodMessages';

export type Day = keyof OpeningHours;

type HoursValue = { open: boolean; from: string; to: string };

export type HoursValues = Record<Day, HoursValue>;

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

export const OPENING_HOURS_FORM = zOpeningHours.superRefine((hours, ctx) => {
  for (const day of DAYS) {
    const span = hours[day];
    if (span && span.close <= span.open)
      ctx.addIssue({ code: 'custom', path: [day, 'close'], message: 'Closes before it opens' });
  }
});

export function hoursField(prefix: string) {
  return (path: readonly PropertyKey[]): string | undefined => {
    const [day, part] = path;
    const known = DAYS.find((candidate) => candidate === day);
    if (!known) return undefined;
    return `${prefix}${known}.${part === 'open' ? 'from' : 'to'}`;
  };
}
