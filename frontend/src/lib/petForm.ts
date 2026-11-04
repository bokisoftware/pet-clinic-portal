import type { CreatePetBody, Pet, PetSex, PetSpecies } from '../api/generated/portal';

export type PetFormValues = {
  name: string;
  species: PetSpecies;
  sex: PetSex;
  breed: string;
  birthDate: string;
  microchip: string;
  neutered: boolean;
};

export const SPECIES: PetSpecies[] = ['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other'];
export const SEXES: PetSex[] = ['male', 'female', 'unknown'];

export function petFormValues(pet?: Pet): PetFormValues {
  return {
    name: pet?.name ?? '',
    species: pet?.species ?? 'dog',
    sex: pet?.sex ?? 'unknown',
    breed: pet?.breed ?? '',
    birthDate: pet?.birthDate ?? '',
    microchip: pet?.microchip ?? '',
    neutered: pet?.neutered ?? false,
  };
}

export function toPetInput(values: PetFormValues): CreatePetBody {
  return {
    name: values.name.trim(),
    species: values.species,
    sex: values.sex,
    breed: values.breed.trim() || null,
    birthDate: values.birthDate || null,
    microchip: values.microchip.trim() || null,
    neutered: values.neutered,
  };
}
