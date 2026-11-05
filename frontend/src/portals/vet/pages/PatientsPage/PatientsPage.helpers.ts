import type { Patient } from '../../../../api/generated';
import { toShortId } from '../../../../lib/ids';

export function patientHref(row: Patient): string {
  return `/clinic/patients/${toShortId(row.pet.id)}`;
}
