import type { Pet } from '../../../../api/generated';

export function matches(pet: Pet, needle: string): boolean {
  return [pet.name, pet.breed ?? '', pet.species, pet.microchip ?? '']
    .join(' ')
    .toLowerCase()
    .includes(needle);
}
