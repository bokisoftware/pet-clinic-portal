import { DAY_MS } from './format';
import type { Pet, PetSpecies } from '../api/generated';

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

function isSpecies(value: string): value is PetSpecies {
  return value in SPECIES_LABEL;
}

export function speciesLabel(species: string): string {
  return isSpecies(species) ? SPECIES_LABEL[species] : species;
}
