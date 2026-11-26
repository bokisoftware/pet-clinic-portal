import './PetPhotoButton.css';
import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import CloseIcon from '@mui/icons-material/Close';
import CameraIcon from '@mui/icons-material/PhotoCameraOutlined';
import { useMutation } from '@tanstack/react-query';
import { replacePetPhoto } from '../../../api/generated';
import { errorMessage, fieldErrorsOf } from '../../../api/problems';
import { useUploadsAllowed } from '../../../lib/useUploadsAllowed';
import { PHOTO_TYPES } from '../../../lib/photos';
import { PetAvatar } from '../PetAvatar';
import type { Props } from './PetPhotoButton.types';

export function PetPhotoButton({ pet, canUpload, onError }: Props) {
  const upload = useMutation({
    mutationFn: (file: File) => replacePetPhoto({ path: { id: pet.id }, body: { file } }),
  });
  const uploadsAllowed = useUploadsAllowed(canUpload);
  const input = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState(false);
  const hasPhoto = pet.photoUpdatedAt !== null;
  const label = hasPhoto ? 'Replace photo' : 'Upload photo';

  function onPick(file: File | undefined) {
    if (!file) return;
    onError(null);
    upload.mutate(file, {
      onError: (error) => onError(fieldErrorsOf(error)[0]?.message ?? errorMessage(error, 'Upload failed')),
      onSettled: () => {
        if (input.current) input.current.value = '';
      },
    });
  }

  return (
    <Box className="pet-photo-button" data-testid="pet-photo-panel">
      <ButtonBase
        className="trigger"
        focusRipple
        disabled={!hasPhoto}
        onClick={() => setViewing(true)}
        aria-label={`View the photo of ${pet.name}`}
        data-testid="view-photo-button"
      >
        <PetAvatar pet={pet} size="md" className="avatar" />
      </ButtonBase>
      {uploadsAllowed && (
        <>
          <input
            ref={input}
            className="file"
            type="file"
            accept={PHOTO_TYPES}
            disabled={upload.isPending}
            onChange={(event) => onPick(event.target.files?.[0])}
            data-testid="photo-input"
            aria-label="Photo file"
          />
          <Tooltip title={label}>
            <IconButton
              size="small"
              className="badge"
              disabled={upload.isPending}
              onClick={() => input.current?.click()}
              aria-label={label}
              data-testid="upload-photo-button"
            >
              <CameraIcon fontSize="inherit" />
            </IconButton>
          </Tooltip>
        </>
      )}
      <Dialog
        open={viewing}
        onClose={() => setViewing(false)}
        maxWidth="sm"
        data-testid="pet-photo-dialog"
        slotProps={{ paper: { className: 'pet-photo-dialog', 'aria-label': `Photo of ${pet.name}` } }}
      >
        <IconButton className="close" aria-label="Close" onClick={() => setViewing(false)}>
          <CloseIcon />
        </IconButton>
        <PetAvatar pet={pet} size="md" className="large" />
      </Dialog>
    </Box>
  );
}
