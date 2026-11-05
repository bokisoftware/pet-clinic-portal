import type { Pet } from '../../../../api/generated';

export type Props = {
  open: boolean;
  pet?: Pet;
  onClose: () => void;
};
