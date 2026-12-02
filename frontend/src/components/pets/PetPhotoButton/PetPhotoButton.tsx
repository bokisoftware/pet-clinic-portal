import './PetPhotoButton.css';
import { useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import CloseIcon from '@mui/icons-material/Close';
import CameraIcon from '@mui/icons-material/PhotoCameraOutlined';
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from '../../../utils/photos';
import { UploadSheet } from '../../files/UploadSheet';
import { PetAvatar } from '../PetAvatar';
import type { Pet } from '../../../api/generated';

export type Props = { pet: Pet; canUpload: boolean; onError: (message: string | null) => void };

export function PetPhotoButton({ pet, canUpload }: Props) {
  const [viewing, setViewing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const hasPhoto = pet.photoUpdatedAt !== null;
  const label = hasPhoto ? 'Replace photo' : 'Upload photo';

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
      {canUpload && (
        <>
          <Tooltip title={label}>
            <IconButton
              size="small"
              className="badge"
              onClick={() => setUploading(true)}
              aria-label={label}
              data-testid="upload-photo-button"
            >
              <CameraIcon fontSize="inherit" />
            </IconButton>
          </Tooltip>
          <UploadSheet
            open={uploading}
            title={label}
            endpoint={`/api/v1/pets/${pet.id}/photo`}
            method="PUT"
            accept={PHOTO_TYPES}
            maxBytes={PHOTO_MAX_BYTES}
            crop
            onClose={() => setUploading(false)}
          />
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
