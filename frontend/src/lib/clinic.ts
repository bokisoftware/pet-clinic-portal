import type { Clinic } from '../api/generated/portal';
import type { DayKey } from './clinic.types';
const DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function todayKey(timeZone: string, now: Date = new Date()): DayKey {
  try {
    const short = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(now).toLowerCase();
    return DAYS.find((d) => short.startsWith(d)) ?? DAYS[now.getDay()] ?? 'mon';
  } catch {
    return DAYS[now.getDay()] ?? 'mon';
  }
}

export function describeTodayHours(
  clinic: Pick<Clinic, 'openingHours' | 'timezone'>,
  now: Date = new Date(),
): string {
  const hours = clinic.openingHours[todayKey(clinic.timezone, now)];
  return hours ? `Open today ${hours.open}–${hours.close}` : 'Closed today';
}
