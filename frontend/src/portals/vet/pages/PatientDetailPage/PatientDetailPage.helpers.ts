import type { Appointment } from '../../../../api/generated';

export function newestFirst(appointments: Appointment[]): Appointment[] {
  return [...appointments].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}
