import type { PetSpecies } from '../../../api/types'

const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dog',
  cat: 'Cat',
  rabbit: 'Rabbit',
  bird: 'Bird',
  reptile: 'Reptile',
  other: 'Other',
}

export function speciesLabel(species: PetSpecies): string {
  return SPECIES_LABEL[species]
}
