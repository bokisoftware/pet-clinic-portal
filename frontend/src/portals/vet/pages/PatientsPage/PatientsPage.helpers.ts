import type { Patient } from '../../../../api/generated';
import { vetPath } from '../../../../app/paths';

export function patientHref(row: Patient): string {
  return vetPath.patient(row.pet.id);
}

export function patientSearchText({ pet, owner }: Patient): string {
  return [pet.name, pet.breed, owner.displayName, owner.email, owner.phone, pet.microchip]
    .filter(Boolean)
    .join(' ');
}
