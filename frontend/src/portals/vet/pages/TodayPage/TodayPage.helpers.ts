import type { Appointment, AppointmentRisk } from '../../../../api/generated';
import type { RiskyAppointment } from './TodayPage.types';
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
  return risky.sort((first, second) => second.risk.probability - first.risk.probability).slice(0, 6);
}
