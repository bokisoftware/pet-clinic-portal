import type { Me } from '../api/generated';

export type Regional = Me['preferences'];

export type DateOrder = NonNullable<Regional['dateOrder']>;

export type HourCycle = NonNullable<Regional['hourCycle']>;

export type DateOrderOption = { value: DateOrder; example: string };

const NONE: Regional = { timeZone: null, dateOrder: null, hourCycle: null };

let current: Regional = NONE;

export function setRegional(preferences: Regional | null | undefined): void {
  current = preferences ?? NONE;
}

export function getRegional(): Regional {
  return current;
}

export function regionalKey(): string {
  return `${current.timeZone ?? ''}|${current.dateOrder ?? ''}|${current.hourCycle ?? ''}`;
}

const LOCALE: Record<DateOrder, string> = { dmy: 'en-GB', mdy: 'en-US', ymd: 'en-GB' };

export function regionalLocale(): string | undefined {
  return current.dateOrder ? LOCALE[current.dateOrder] : undefined;
}

export function displayZone(timeZone: string | undefined): string | undefined {
  return current.timeZone ?? timeZone;
}

export function dateTimeFormat(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const showsTime = options.hour !== undefined || options.timeStyle !== undefined;
  return new Intl.DateTimeFormat(regionalLocale(), {
    ...options,
    ...(showsTime && current.hourCycle ? { hourCycle: current.hourCycle } : {}),
  });
}

export function numberFormat(options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  return new Intl.NumberFormat(regionalLocale(), options);
}

export function isoDate(date: Date, timeZone: string | undefined): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(date);
}

export const DATE_ORDERS: DateOrderOption[] = [
  { value: 'dmy', example: '2 Nov 2026' },
  { value: 'mdy', example: 'Nov 2, 2026' },
  { value: 'ymd', example: '2026-11-02' },
];
