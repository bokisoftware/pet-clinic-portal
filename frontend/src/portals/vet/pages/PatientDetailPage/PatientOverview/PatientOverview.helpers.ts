import type { VaccinationStatus } from '../../../lib/patientRecords.types';
import { formatDate } from '../../../../../lib/format';
import type { Appointment } from '../../../../../api/generated';

export function vaccinationLabel(status: VaccinationStatus): string {
  if (!status.nextDueAt) return 'No booster set';
  const date = formatDate(status.nextDueAt);
  if (status.state === 'overdue') return `Overdue since ${date}`;
  return `Due ${date}`;
}

export function isUpcoming(appointment: Appointment, now: number): boolean {
  return (
    (appointment.status === 'requested' || appointment.status === 'confirmed') &&
    Date.parse(appointment.endsAt) >= now
  );
}
