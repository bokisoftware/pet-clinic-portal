import './PetFormDialog.css'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import FormControlLabel from '@mui/material/FormControlLabel'
import Checkbox from '@mui/material/Checkbox'
import Alert from '@mui/material/Alert'
import { ApiError, fieldErrorsOf } from '../../api/client'
import type { CreatePetInput, Pet, PetSex, PetSpecies } from '../../api/types'

export type PetFormValues = {
  name: string
  species: PetSpecies
  sex: PetSex
  breed: string
  birthDate: string
  microchip: string
  neutered: boolean
}

type Props = {
  open: boolean
  pet?: Pet
  onSubmit: (values: CreatePetInput) => Promise<void>
  onClose: () => void
}

const SPECIES: PetSpecies[] = ['dog', 'cat', 'rabbit', 'bird', 'reptile', 'other']
const SEXES: PetSex[] = ['male', 'female', 'unknown']

function toValues(pet: Pet | undefined): PetFormValues {
  return {
    name: pet?.name ?? '',
    species: pet?.species ?? 'dog',
    sex: pet?.sex ?? 'unknown',
    breed: pet?.breed ?? '',
    birthDate: pet?.birthDate ?? '',
    microchip: pet?.microchip ?? '',
    neutered: pet?.neutered ?? false,
  }
}

/** Form values → API body; empty strings become null so the API clears the field. */
export function toPetInput(values: PetFormValues): CreatePetInput {
  return {
    name: values.name.trim(),
    species: values.species,
    sex: values.sex,
    breed: values.breed.trim() || null,
    birthDate: values.birthDate || null,
    microchip: values.microchip.trim() || null,
    neutered: values.neutered,
  }
}

// Add/edit a pet. API field errors (details[].path) are shown on the matching field (section 18.4).
export function PetFormDialog({ open, pet, onSubmit, onClose }: Props) {
  const form = useForm<PetFormValues>({ defaultValues: toValues(pet) })
  const rootError = form.formState.errors.root?.message

  useEffect(() => {
    if (open) form.reset(toValues(pet))
  }, [open, pet, form])

  async function submit(values: PetFormValues) {
    try {
      await onSubmit(toPetInput(values))
      onClose()
    } catch (err) {
      const details = fieldErrorsOf(err)
      for (const d of details) {
        if (d.path in values) form.setError(d.path as keyof PetFormValues, { message: d.message })
      }
      if (details.length === 0) {
        form.setError('root', {
          message: err instanceof ApiError ? err.message : 'Saving failed. Try again.',
        })
      }
    }
  }

  return (
    <Dialog
      className="pet-form-dialog"
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      data-testid="pet-form-dialog"
    >
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <DialogTitle>{pet ? `Edit ${pet.name}` : 'Add a pet'}</DialogTitle>
        <DialogContent className="content">
          <Controller
            name="name"
            control={form.control}
            rules={{ required: 'Name is required' }}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Name"
                fullWidth
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': 'pet-name-input' } }}
              />
            )}
          />
          <div className="row">
            <Controller
              name="species"
              control={form.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  label="Species"
                  fullWidth
                  slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'pet-species-select' } }}
                >
                  {SPECIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </TextField>
              )}
            />
            <Controller
              name="sex"
              control={form.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  label="Sex"
                  fullWidth
                  slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'pet-sex-select' } }}
                >
                  {SEXES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </TextField>
              )}
            />
          </div>
          <Controller
            name="breed"
            control={form.control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Breed"
                fullWidth
                slotProps={{ htmlInput: { 'data-testid': 'pet-breed-input' } }}
              />
            )}
          />
          <div className="row">
            <Controller
              name="birthDate"
              control={form.control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  type="date"
                  label="Born"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { 'data-testid': 'pet-birth-date-input' },
                  }}
                />
              )}
            />
            <Controller
              name="microchip"
              control={form.control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Microchip"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{ htmlInput: { 'data-testid': 'pet-microchip-input' } }}
                />
              )}
            />
          </div>
          <Controller
            name="neutered"
            control={form.control}
            render={({ field }) => (
              <FormControlLabel
                className="neutered"
                label="Neutered"
                control={
                  <Checkbox
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                    data-testid="pet-neutered-checkbox"
                  />
                }
              />
            )}
          />
          {rootError && (
            <Alert severity="error" data-testid="pet-form-error">
              {rootError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions className="actions">
          <Button onClick={onClose} data-testid="cancel-button">
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={form.formState.isSubmitting}
            data-testid="save-pet-button"
          >
            {pet ? 'Save' : 'Add pet'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
