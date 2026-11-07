import type { Appointment } from '../../../../api/generated';

export function newestFirst(appointments: Appointment[]): Appointment[] {
  return [...appointments].sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt));
}
