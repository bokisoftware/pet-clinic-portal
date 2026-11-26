import { DAY_MS } from './format';
import { PetSpecies, type Pet } from '../api/generated';

export function describeAge(birthDate: string | null, now: Date = new Date()): string | null {
  if (!birthDate) return null;
  const born = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(born.getTime())) return null;
  const days = Math.floor((now.getTime() - born.getTime()) / DAY_MS);
  if (days < 0) return null;
  if (days < 14) return 'newborn';
  if (days < 61) return plural(Math.floor(days / 7), 'week');
  const months =
    (now.getUTCFullYear() - born.getUTCFullYear()) * 12 + (now.getUTCMonth() - born.getUTCMonth());
  const adjusted = now.getUTCDate() < born.getUTCDate() ? months - 1 : months;
  if (adjusted < 24) return plural(Math.max(adjusted, 2), 'month');
  return plural(Math.floor(adjusted / 12), 'year');
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

export function sexLabel(sex: Pet['sex']): string | null {
  if (sex === 'unknown') return null;
  return sex === 'male' ? 'Male' : 'Female';
}

const SPECIES_LABEL: Record<PetSpecies, string> = {
  dog: 'Dog',
  cat: 'Cat',
  rabbit: 'Rabbit',
  bird: 'Bird',
  reptile: 'Reptile',
  other: 'Other',
};

export const SPECIES_PLURAL: Record<PetSpecies, string> = {
  dog: 'Dogs',
  cat: 'Cats',
  rabbit: 'Rabbits',
  bird: 'Birds',
  reptile: 'Reptiles',
  other: 'Other pets',
};

function isSpecies(value: string): value is PetSpecies {
  return value in SPECIES_LABEL;
}

export function speciesLabel(species: string): string {
  return isSpecies(species) ? SPECIES_LABEL[species] : species;
}

export const SPECIES_OPTIONS = Object.values(PetSpecies).map((value) => ({
  value,
  label: SPECIES_LABEL[value],
}));

export function petSummary(pet: Pick<Pet, 'breed' | 'sex' | 'neutered' | 'birthDate'>): string {
  const sex = sexLabel(pet.sex);
  const sexText = sex && pet.neutered ? `${sex}, neutered` : (sex ?? (pet.neutered ? 'Neutered' : null));
  return [pet.breed, sexText, describeAge(pet.birthDate)].filter(Boolean).join(' · ');
}
