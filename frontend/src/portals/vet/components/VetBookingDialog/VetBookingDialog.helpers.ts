import type { Patient } from '../../../../api/generated';

export function patientLabel(row: Patient): string {
  return `${row.pet.name} · ${row.owner.displayName}`;
}
