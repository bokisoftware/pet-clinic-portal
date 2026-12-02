import { HOUR_MS, MINUTE_MS, toZonedParts, zonedDateIso, zonedTimeToUtc } from '../common/time.js';

const SLOT_STEP_MINUTES = 15;
export const ALLOWED_DURATIONS = [15, 30, 60] as const;
export type DurationMinutes = (typeof ALLOWED_DURATIONS)[number];
export const DEFAULT_DURATION_MINUTES = 30;

export const MIN_LEAD_MS = 1 * HOUR_MS;
export const OWNER_CANCEL_WINDOW_MS = 2 * HOUR_MS;

export const SLOT_STEP_MS = SLOT_STEP_MINUTES * MINUTE_MS;

export function isAllowedDuration(minutes: number): minutes is DurationMinutes {
  return ALLOWED_DURATIONS.some((allowed) => allowed === minutes);
}

export function allowedDurationsText(): string {
  const choices = ALLOWED_DURATIONS.map(String);
  return `${choices.slice(0, -1).join(', ')} or ${choices.at(-1) ?? ''} minutes`;
}

export function hoursText(ms: number): string {
  const hours = ms / HOUR_MS;
  return hours === 1 ? '1 hour' : `${hours} hours`;
}

export function overlaps(firstStart: Date, firstEnd: Date, secondStart: Date, secondEnd: Date): boolean {
  return firstStart < secondEnd && secondStart < firstEnd;
}

export type ClinicHours = {
  timezone: string;
  openingHours: Record<string, { open: string; close: string } | null>;
};

export function openingWindow(clinic: ClinicHours, date: string): { open: Date; close: Date } | null {
  const noon = zonedTimeToUtc(date, '12:00', clinic.timezone);
  const weekday = toZonedParts(noon, clinic.timezone).weekday;
  const hours = clinic.openingHours[weekday];
  if (!hours) return null;
  return {
    open: zonedTimeToUtc(date, hours.open, clinic.timezone),
    close: zonedTimeToUtc(date, hours.close, clinic.timezone),
  };
}

export function insideOpeningHours(clinic: ClinicHours, startsAt: Date, endsAt: Date): boolean {
  const window = openingWindow(clinic, zonedDateIso(startsAt, clinic.timezone));
  if (!window) return false;
  return startsAt >= window.open && endsAt <= window.close;
}
