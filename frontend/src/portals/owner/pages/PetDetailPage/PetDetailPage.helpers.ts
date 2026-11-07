import type { Pet } from '../../../../api/generated';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';
import { formatCalendarDate } from '../../../../lib/format';
import { describeAge, sexLabel } from '../../../../lib/pets';

function bornText(birthDate: string | null): string {
  if (!birthDate) return '—';
  const age = describeAge(birthDate);
  return `${formatCalendarDate(birthDate)}${age ? ` · ${age}` : ''}`;
}

export function petFacts(pet: Pet): ObjectFact[] {
  return [
    { label: 'Breed', value: pet.breed ?? '—', testId: 'pet-breed' },
    { label: 'Sex', value: sexLabel(pet.sex) ?? 'Unknown' },
    { label: 'Born', value: bornText(pet.birthDate) },
    { label: 'Neutered', value: pet.neutered ? 'Yes' : 'No' },
    { label: 'Microchip', value: pet.microchip ?? '—' },
  ];
}
