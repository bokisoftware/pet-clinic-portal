import type { Pet } from '../../../api/generated';

export type AboutPet = Pick<Pet, 'species' | 'breed' | 'sex' | 'neutered' | 'birthDate' | 'microchip'>;

export type AboutOwner = { displayName: string; phone: string; email: string };

export type Props = {
  pet: AboutPet;
  owner?: AboutOwner | undefined;
  onEdit?: (() => void) | undefined;
  editLabel?: string;
};
