import type { Pet, PetRecord } from '../../../api/generated';

export type Props = {
  pet: Pet;
  records: PetRecord[] | undefined;
  archivedTestId: string;
  showSpecies?: boolean;
};
