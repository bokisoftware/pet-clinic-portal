import type { CreatePetBody, Pet } from '../../api/generated';

export type Props = {
  open: boolean;
  pet?: Pet;
  onSubmit: (values: CreatePetBody) => Promise<void>;
  onClose: () => void;
};
