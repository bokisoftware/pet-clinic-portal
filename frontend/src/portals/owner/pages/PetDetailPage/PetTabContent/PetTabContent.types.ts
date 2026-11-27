import type { Pet } from '../../../../../api/generated';
import type { PetQueries, PetTab } from '../PetDetailPage.types';

export type Props = {
  tab: PetTab;
  pet: Pet;
  queries: PetQueries;
  timeZone: string | undefined;
  userId: string | undefined;
  onEdit: () => void;
};
