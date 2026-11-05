import { SPECIES_OPTIONS } from './PatientsTab.constants';

export function speciesLabel(species: string): string {
  return SPECIES_OPTIONS.find((option) => option.value === species)?.label ?? species;
}
