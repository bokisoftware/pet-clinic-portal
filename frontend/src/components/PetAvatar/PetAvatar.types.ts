import type { Pet } from '../../api/generated/portal';

export type Props = {
  pet: Pick<Pet, 'id' | 'photoUpdatedAt' | 'name' | 'species'>;
  size?: 'sm' | 'md' | 'lg' | 'cover';
  clinicId?: string;
  className?: string;
};
