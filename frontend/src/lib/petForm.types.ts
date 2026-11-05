import type { PetSex, PetSpecies } from '../api/generated';

export type PetFormValues = {
  name: string;
  species: PetSpecies;
  sex: PetSex;
  breed: string;
  birthDate: string;
  microchip: string;
  neutered: boolean;
};
