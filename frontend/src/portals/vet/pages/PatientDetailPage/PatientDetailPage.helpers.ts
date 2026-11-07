import type { Appointment, Pet } from '../../../../api/generated';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';
import { formatCalendarDate } from '../../../../lib/format';
import { describeAge, sexLabel } from '../../../../lib/pets';

export function newestFirst(appointments: Appointment[]): Appointment[] {
  return [...appointments].sort((first, second) => Date.parse(second.startsAt) - Date.parse(first.startsAt));
}

function ageText(birthDate: string | null | undefined): string {
  if (!birthDate) return '—';
  return `${describeAge(birthDate) ?? '—'} · ${formatCalendarDate(birthDate)}`;
}

export function petFacts(pet: Pet): ObjectFact[] {
  return [
    { label: 'Breed', value: pet.breed ?? '—' },
    { label: 'Sex', value: sexLabel(pet.sex) ?? 'Unknown' },
    { label: 'Age', value: ageText(pet.birthDate) },
    { label: 'Neutered', value: pet.neutered ? 'Yes' : 'No' },
    { label: 'Microchip', value: pet.microchip ?? '—' },
  ];
}

export function importedNotice(count: number): string {
  return count === 1 ? '1 record added' : `${count} records added`;
}
