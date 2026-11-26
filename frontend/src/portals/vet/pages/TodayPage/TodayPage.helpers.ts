import type { Appointment, AppointmentRisk } from '../../../../api/generated';
import { minutesIn } from '../../../../lib/format';
import { dateTimeFormat, displayZone } from '../../../../lib/regional';
import type { RiskyAppointment } from './TodayPage.types';
export const REQUESTS_SHOWN = 4;
const RISKY_SHOWN = 3;

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function greetingFor(now: number, timeZone: string | undefined, name: string): string {
  const hour = minutesIn(new Date(now).toISOString(), displayZone(timeZone)) / 60;
  const hello = greeting(hour);
  return name ? `${hello}, ${name}` : hello;
}

export function longDate(now: number, timeZone: string | undefined): string {
  return dateTimeFormat({
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: displayZone(timeZone),
  }).format(new Date(now));
}

export function daySummary(count: number, next: string | undefined): string {
  if (count === 0) return 'Nothing booked today.';
  const visits = count === 1 ? '1 appointment' : `${String(count)} appointments`;
  return next ? `${visits} today, next at ${next}.` : `${visits} today, all done.`;
}

export function startOfDay(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function riskiest(
  upcoming: Appointment[],
  risks: Map<string, AppointmentRisk> | undefined,
): RiskyAppointment[] {
  const risky: RiskyAppointment[] = [];
  for (const appointment of upcoming) {
    const risk = risks?.get(appointment.id);
    if (risk && risk.level !== 'low') risky.push({ appointment, risk });
  }
  return risky
    .sort((first, second) => second.risk.probability - first.risk.probability)
    .slice(0, RISKY_SHOWN);
}
