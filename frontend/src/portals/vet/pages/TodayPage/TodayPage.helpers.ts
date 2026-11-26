import type { Appointment, AppointmentRisk } from '../../../../api/generated';
import { dateTimeFormat, displayZone } from '../../../../lib/regional';
import type { RiskyAppointment } from './TodayPage.types';
export const REQUESTS_SHOWN = 4;
const RISKY_SHOWN = 3;

export function longDate(now: number, timeZone: string | undefined): string {
  return dateTimeFormat({
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: displayZone(timeZone),
  }).format(new Date(now));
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
