import './PetPhotoButton.css';
import { useRef } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import CameraIcon from '@mui/icons-material/PhotoCameraOutlined';
import { errorMessage, fieldErrorsOf } from '../../api/client';
import { useUploadPetPhoto, type PhotoScope } from '../../api/hooks/usePetPhoto';
import type { Pet } from '../../api/types';
import { PetAvatar } from '../PetAvatar';
import { MAX_PHOTO_BYTES, PHOTO_TYPES } from '../../lib/photos';

type Props = { pet: Pet; scope: PhotoScope; onError: (message: string | null) => void };

export function PetPhotoButton({ pet, scope, onError }: Props) {
  const upload = useUploadPetPhoto(scope, pet.id);
  const input = useRef<HTMLInputElement>(null);
  const label = pet.photoUpdatedAt ? 'Replace photo' : 'Upload photo';

  async function onPick(file: File | undefined) {
    if (!file) return;
    onError(null);
    if (file.size > MAX_PHOTO_BYTES) {
      onError('Larger than 5 MB');
      return;
    }
    try {
      await upload.mutateAsync(file);
    } catch (err) {
      const field = fieldErrorsOf(err)[0];
      onError(field?.message ?? errorMessage(err, 'Upload failed'));
    } finally {
      if (input.current) input.current.value = '';
    }
  }

  return (
    <Box className="pet-photo-button" data-testid="pet-photo-panel">
      <input
        ref={input}
        className="file"
        type="file"
        accept={PHOTO_TYPES}
        disabled={upload.isPending}
        onChange={(event) => void onPick(event.target.files?.[0])}
        data-testid="photo-input"
        aria-label="Photo file"
      />
      <ButtonBase
        className="trigger"
        focusRipple
        disabled={upload.isPending}
        onClick={() => input.current?.click()}
        aria-label={label}
        title={label}
        data-testid="upload-photo-button"
      >
        <PetAvatar pet={pet} size="md" className="avatar" />
        <Box component="span" className="badge">
          <CameraIcon fontSize="inherit" />
        </Box>
      </ButtonBase>
    </Box>
  );
}
