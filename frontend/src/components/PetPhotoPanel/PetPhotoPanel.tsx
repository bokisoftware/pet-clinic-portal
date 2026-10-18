import './PetPhotoPanel.css'
import { useRef, useState } from 'react'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import { ApiError, fieldErrorsOf } from '../../api/client'
import { useRemovePetPhoto, useUploadPetPhoto, type PhotoScope } from '../../api/hooks/usePetPhoto'
import type { Pet } from '../../api/types'
import { PetAvatar } from '../PetAvatar'

type Props = {
  pet: Pick<Pet, 'id' | 'name' | 'species' | 'photoUpdatedAt'>
  scope: PhotoScope
  /** Owners can remove; staff can only replace (ADR 0011). */
  canRemove: boolean
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/avif'
const MAX_BYTES = 5 * 1024 * 1024

/** The large avatar with its file input: pick a file to upload or replace, or remove it. */
export function PetPhotoPanel({ pet, scope, canRemove }: Props) {
  const upload = useUploadPetPhoto(scope, pet.id)
  const remove = useRemovePetPhoto(pet.id)
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const busy = upload.isPending || remove.isPending
  const hasPhoto = pet.photoUpdatedAt !== null

  async function onPick(file: File | undefined) {
    if (!file) return
    setError(null)
    if (file.size > MAX_BYTES) {
      setError('Larger than 5 MB')
      return
    }
    try {
      await upload.mutateAsync(file)
    } catch (err) {
      const field = fieldErrorsOf(err)[0]
      setError(field?.message ?? (err instanceof ApiError ? err.message : 'Upload failed'))
    } finally {
      if (input.current) input.current.value = ''
    }
  }

  async function onRemove() {
    setError(null)
    try {
      await remove.mutateAsync()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Remove failed')
    }
  }

  return (
    <div className="pet-photo-panel" data-testid="pet-photo-panel">
      <PetAvatar pet={pet} size="lg" />
      <div className="actions">
        <input
          ref={input}
          className="file"
          type="file"
          accept={ACCEPT}
          disabled={busy}
          onChange={(e) => void onPick(e.target.files?.[0])}
          data-testid="photo-input"
          aria-label="Photo file"
        />
        <Button
          variant="outlined"
          size="small"
          disabled={busy}
          onClick={() => input.current?.click()}
          data-testid="upload-photo-button"
        >
          {hasPhoto ? 'Replace photo' : 'Upload photo'}
        </Button>
        {canRemove && hasPhoto && (
          <Button
            size="small"
            color="error"
            disabled={busy}
            onClick={() => void onRemove()}
            data-testid="remove-photo-button"
          >
            Remove
          </Button>
        )}
        {error && (
          <Alert severity="error" className="error" onClose={() => setError(null)} data-testid="photo-error">
            {error}
          </Alert>
        )}
      </div>
    </div>
  )
}
