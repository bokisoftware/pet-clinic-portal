import './PetAvatar.css';
import clsx from 'clsx';
import { useQuery } from '@tanstack/react-query';
import { getPatientPhoto, getPetPhoto } from '../../../api/generated';
import {
  getPatientPhotoQueryKey,
  getPetPhotoQueryKey,
} from '../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../api/queryClient';
import { useObjectUrl } from '../../../hooks/useObjectUrl';
import { useAuth } from '../../../auth/useAuth';
import { SpeciesIcon } from './SpeciesIcon';
import type { Pet } from '../../../api/generated';

export type Props = {
  pet: Pick<Pet, 'id' | 'photoUpdatedAt' | 'name' | 'species'>;
  size?: 'sm' | 'md' | 'lg' | 'cover';
  clinicId?: string;
  className?: string;
};

export function PetAvatar({ pet, size = 'md', clinicId, className }: Props) {
  const { user } = useAuth();
  const owner = user?.role === 'owner';
  const path = { id: pet.id };
  const query = clinicId ? { clinicId } : {};
  const photo = useQuery({
    queryKey: [
      ...(owner ? getPetPhotoQueryKey({ path }) : getPatientPhotoQueryKey({ path, query })),
      pet.photoUpdatedAt,
    ],
    queryFn: async ({ signal }) =>
      owner
        ? (await getPetPhoto({ path, signal })).data
        : (await getPatientPhoto({ path, query, signal })).data,
    enabled: pet.photoUpdatedAt !== null,
    staleTime: Infinity,
    meta: MANUAL_REFRESH,
  });
  const url = useObjectUrl(photo.data);
  const hasPhoto = pet.photoUpdatedAt !== null && url !== undefined;
  return (
    <div
      className={clsx('pet-avatar', size, pet.species, hasPhoto && 'has-photo', className)}
      data-testid="pet-avatar"
      data-has-photo={hasPhoto}
      role="img"
      aria-label={hasPhoto ? `Photo of ${pet.name}` : `No photo of ${pet.name}`}
    >
      {hasPhoto ? (
        <img className="img" src={url} alt="" data-testid="pet-photo-img" />
      ) : (
        <SpeciesIcon species={pet.species} className="icon" />
      )}
    </div>
  );
}
