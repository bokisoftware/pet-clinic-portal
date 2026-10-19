import './PetAvatar.css'
import PetsIcon from '@mui/icons-material/Pets'
import clsx from 'clsx'
import { usePetPhotoUrl, type PhotoRef } from '../../api/hooks/usePetPhoto'
import type { Pet } from '../../api/types'
import { useAuth } from '../../auth/useAuth'

type Props = {
  pet: PhotoRef & Pick<Pet, 'name' | 'species'>
  size?: 'sm' | 'md' | 'lg' | 'cover'
  /** Admins read patients of a named clinic; owners and vets never pass this. */
  clinicId?: string
  className?: string
}

/** The pet's photo when it has one, otherwise a paw on a tinted square (ADR 0011). `cover` fills its parent's width at 4:3. */
export function PetAvatar({ pet, size = 'md', clinicId, className }: Props) {
  const { user } = useAuth()
  const scope = user?.role === 'owner' ? 'pets' : 'patients'
  const photo = usePetPhotoUrl(scope, pet, clinicId)
  const hasPhoto = pet.photoUpdatedAt !== null && photo.data !== undefined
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
        <PetsIcon className="icon" />
      )}
    </div>
  )
}
