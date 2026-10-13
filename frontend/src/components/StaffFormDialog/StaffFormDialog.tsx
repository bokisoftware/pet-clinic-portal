import './StaffFormDialog.css'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import { ApiError, fieldErrorsOf } from '../../api/client'
import type { CreateStaffInput, StaffMember, UpdateStaffInput } from '../../api/types'

export type StaffFormValues = { email: string; password: string; displayName: string; specialties: string }

export function toCreateStaffInput(v: StaffFormValues): CreateStaffInput {
  return {
    email: v.email.trim(),
    password: v.password,
    displayName: v.displayName.trim(),
    specialties: splitSpecialties(v.specialties),
  }
}

export function toUpdateStaffInput(v: StaffFormValues): UpdateStaffInput {
  return { displayName: v.displayName.trim(), specialties: splitSpecialties(v.specialties) }
}

export function splitSpecialties(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

type Props = {
  open: boolean
  staff?: StaffMember | undefined
  onCreate: (body: CreateStaffInput) => Promise<void>
  onUpdate: (body: UpdateStaffInput) => Promise<void>
  onClose: () => void
}

// Create a vet (email, password, name, specialties) or edit name and specialties (admin, and vets for themselves).
export function StaffFormDialog({ open, staff, onCreate, onUpdate, onClose }: Props) {
  const form = useForm<StaffFormValues>({
    defaultValues: { email: '', password: '', displayName: '', specialties: '' },
  })
  const rootError = form.formState.errors.root?.message

  useEffect(() => {
    if (open)
      form.reset({
        email: '',
        password: '',
        displayName: staff?.displayName ?? '',
        specialties: staff?.specialties.join(', ') ?? '',
      })
  }, [open, staff, form])

  async function submit(values: StaffFormValues) {
    try {
      if (staff) await onUpdate(toUpdateStaffInput(values))
      else await onCreate(toCreateStaffInput(values))
      onClose()
    } catch (err) {
      const details = fieldErrorsOf(err)
      for (const d of details) {
        if (d.path === 'email' || d.path === 'password' || d.path === 'displayName')
          form.setError(d.path, { message: d.message })
      }
      if (details.length === 0)
        form.setError('root', {
          message: err instanceof ApiError ? err.message : 'Saving failed. Try again.',
        })
    }
  }

  return (
    <Dialog
      className="staff-form-dialog"
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      data-testid="staff-form-dialog"
    >
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <DialogTitle>{staff ? `Edit ${staff.displayName}` : 'New staff member'}</DialogTitle>
        <DialogContent className="content">
          <Controller
            name="displayName"
            control={form.control}
            rules={{ required: 'Name is required' }}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Display name"
                fullWidth
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': 'staff-name-input' } }}
              />
            )}
          />
          {!staff && (
            <>
              <Controller
                name="email"
                control={form.control}
                rules={{ required: 'Email is required' }}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    type="email"
                    label="Email"
                    fullWidth
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                    slotProps={{ htmlInput: { 'data-testid': 'staff-email-input' } }}
                  />
                )}
              />
              <Controller
                name="password"
                control={form.control}
                rules={{
                  required: 'Password is required',
                  minLength: { value: 8, message: 'At least 8 characters' },
                }}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    type="password"
                    label="Initial password"
                    fullWidth
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                    slotProps={{ htmlInput: { 'data-testid': 'staff-password-input' } }}
                  />
                )}
              />
            </>
          )}
          <Controller
            name="specialties"
            control={form.control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Specialties (comma separated)"
                fullWidth
                slotProps={{ htmlInput: { 'data-testid': 'staff-specialties-input' } }}
              />
            )}
          />
          {rootError && (
            <Alert severity="error" data-testid="staff-form-error">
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
            data-testid="save-staff-button"
          >
            {staff ? 'Save' : 'Create'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
