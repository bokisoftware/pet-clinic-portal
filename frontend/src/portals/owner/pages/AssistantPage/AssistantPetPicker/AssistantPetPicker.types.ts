import type { Pet } from '../../../../../api/generated';

export type Props = {
  pets: Pet[];
  chosenId: string | null;
  disabled: boolean;
  onPick: (petId: string | null) => void;
};
