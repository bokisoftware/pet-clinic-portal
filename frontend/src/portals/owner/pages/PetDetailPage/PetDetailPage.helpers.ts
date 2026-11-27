import type { Pet } from '../../../../api/generated';
import type { ObjectFact } from '../../../../components/ui/ObjectHeader/ObjectHeader.types';

export function petFacts(pet: Pet): ObjectFact[] {
  return pet.microchip ? [{ label: 'Microchip', value: pet.microchip, mono: true }] : [];
}
