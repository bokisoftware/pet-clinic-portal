import type { Appointment, Pet } from '../../../../api/generated';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';

export function newestFirst(appointments: Appointment[]): Appointment[] {
  return [...appointments].sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt));
}

export function petFacts(pet: Pet): ObjectFact[] {
  return pet.microchip ? [{ label: 'Microchip', value: pet.microchip, mono: true }] : [];
}

export function importedNotice(count: number): string {
  return count === 1 ? '1 record added' : `${count} records added`;
}
