import type { Clinic } from '../api/generated';

export type DayKey = keyof Clinic['openingHours'];

const DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function todayKey(timeZone: string, now: Date = new Date()): DayKey {
  try {
    const short = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(now).toLowerCase();
    return DAYS.find((day) => short.startsWith(day)) ?? DAYS[now.getDay()] ?? 'mon';
  } catch {
    return DAYS[now.getDay()] ?? 'mon';
  }
}

export function describeTodayHours(
  clinic: Pick<Clinic, 'openingHours' | 'timezone'>,
  now: Date = new Date(),
): string {
  const hours = clinic.openingHours[todayKey(clinic.timezone, now)];
  if (!hours) return 'Closed today';
  const clock = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: clinic.timezone,
  }).format(now);
  if (clock < hours.open) return `Opens today at ${hours.open}`;
  return clock < hours.close ? `Open today until ${hours.close}` : 'Closed now';
}
