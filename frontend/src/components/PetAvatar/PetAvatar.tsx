import './PetAvatar.css';
import clsx from 'clsx';
import { usePetPhotoUrl, type PhotoRef } from '../../api/hooks/usePetPhoto';
import type { Pet } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { SpeciesIcon } from '../SpeciesIcon';

type Props = {
  pet: PhotoRef & Pick<Pet, 'name' | 'species'>;
  size?: 'sm' | 'md' | 'lg' | 'cover';
  clinicId?: string;
  className?: string;
};

export function PetAvatar({ pet, size = 'md', clinicId, className }: Props) {
  const { user } = useAuth();
  const scope = user?.role === 'owner' ? 'pets' : 'patients';
  const photo = usePetPhotoUrl(scope, pet, clinicId);
  const hasPhoto = pet.photoUpdatedAt !== null && photo.data !== undefined;
  return (
    <div
      className={clsx('pet-avatar', size, pet.species, hasPhoto && 'has-photo', className)}
      data-testid="pet-avatar"
      data-has-photo={hasPhoto}
      role="img"
      aria-label={hasPhoto ? `Photo of ${pet.name}` : `No photo of ${pet.name}`}
    >
      {hasPhoto ? (
        <img className="img" src={photo.data} alt="" data-testid="pet-photo-img" />
      ) : (
        <SpeciesIcon species={pet.species} className="icon" />
      )}
    </div>
  );
}
