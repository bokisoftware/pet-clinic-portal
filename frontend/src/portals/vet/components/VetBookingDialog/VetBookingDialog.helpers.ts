import type { Patient } from '../../../../api/generated';

export function patientLabel(row: Patient): string {
  return `${row.pet.name} · ${row.owner.displayName}`;
}

export function bookingTitle(patient: Patient | undefined): string {
  return patient ? `Book ${patient.pet.name}` : 'New appointment';
}

export function firstDay(date: string | undefined, today: string): string {
  return date && date > today ? date : today;
}
