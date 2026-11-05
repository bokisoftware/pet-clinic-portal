import type { Patient } from '../../../../api/generated';
import { vetPath } from '../../../../app/paths';

export function patientHref(row: Patient): string {
  return vetPath.patient(row.pet.id);
}
