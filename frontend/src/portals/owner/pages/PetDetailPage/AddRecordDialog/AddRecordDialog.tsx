import './AddRecordDialog.css'
import { Controller, useForm } from 'react-hook-form'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import { ApiError, fieldErrorsOf } from '../../../../../api/client'
import { nowLocalInput } from '../../../../../api/format'
import type { CreateRecordInput } from '../../../../../api/types'

type OwnerKind = 'weight' | 'medication' | 'note'

export type AddRecordValues = {
  kind: OwnerKind
  occurredAt: string // datetime-local
  kg: string
  name: string
  dosage: string
  durationDays: string
  text: string
}

type Props = { open: boolean; onSubmit: (body: CreateRecordInput) => Promise<void>; onClose: () => void }

/** Form values → API body for the kinds an owner may create (section 7). */
export function toRecordInput(v: AddRecordValues): CreateRecordInput {
  const occurredAt = new Date(v.occurredAt).toISOString()
  if (v.kind === 'weight') return { kind: 'weight', occurredAt, data: { kg: Number(v.kg) } }
  if (v.kind === 'medication') {
    const data: { name: string; dosage: string; durationDays?: number } = {
      name: v.name.trim(),
      dosage: v.dosage.trim(),
    }
    if (v.durationDays) data.durationDays = Number(v.durationDays)
    return { kind: 'medication', occurredAt, data }
  }
  return { kind: 'note', occurredAt, data: { text: v.text.trim() } }
}

const FIELD_FOR_PATH: Record<string, keyof AddRecordValues> = {
  occurredAt: 'occurredAt',
  kg: 'kg',
  name: 'name',
  dosage: 'dosage',
  durationDays: 'durationDays',
  text: 'text',
}

// Owners add weight, medication and note records; vets have their own editor (step 13).
export function AddRecordDialog({ open, onSubmit, onClose }: Props) {
  const form = useForm<AddRecordValues>({
    defaultValues: {
      kind: 'weight',
      occurredAt: nowLocalInput(),
      kg: '',
      name: '',
      dosage: '',
      durationDays: '',
      text: '',
    },
  })
  const kind = form.watch('kind')
  const rootError = form.formState.errors.root?.message

  async function submit(values: AddRecordValues) {
    try {
      await onSubmit(toRecordInput(values))
      form.reset({
        ...values,
        kg: '',
        name: '',
        dosage: '',
        durationDays: '',
        text: '',
        occurredAt: nowLocalInput(),
      })
      onClose()
    } catch (err) {
      const details = fieldErrorsOf(err)
      for (const d of details) {
        const field = FIELD_FOR_PATH[d.path]
        if (field) form.setError(field, { message: d.message })
      }
      if (details.length === 0)
        form.setError('root', {
          message: err instanceof ApiError ? err.message : 'Saving failed. Try again.',
        })
    }
  }

  return (
    <Dialog
      className="add-record-dialog"
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      data-testid="add-record-dialog"
    >
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <DialogTitle>Add a record</DialogTitle>
        <DialogContent className="content">
          <div className="row">
            <Controller
              name="kind"
              control={form.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  label="Kind"
                  fullWidth
                  slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'record-kind-select' } }}
                >
                  <option value="weight">Weight</option>
                  <option value="medication">Medication</option>
                  <option value="note">Note</option>
                </TextField>
              )}
            />
            <Controller
              name="occurredAt"
              control={form.control}
              rules={{ required: 'Date is required' }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  type="datetime-local"
                  label="When"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { 'data-testid': 'record-occurred-at-input' },
                  }}
                />
              )}
            />
          </div>

          {kind === 'weight' && (
            <Controller
              name="kg"
              control={form.control}
              rules={{ required: 'Weight is required', validate: (v) => Number(v) > 0 || 'Must be above 0' }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  type="number"
                  label="Weight (kg)"
                  fullWidth
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{ htmlInput: { 'data-testid': 'record-kg-input', step: '0.1', min: '0' } }}
                />
              )}
            />
          )}

          {kind === 'medication' && (
            <>
              <Controller
                name="name"
                control={form.control}
                rules={{ required: 'Medication name is required' }}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Medication"
                    fullWidth
                    error={fieldState.invalid}
                    helperText={fieldState.error?.message}
                    slotProps={{ htmlInput: { 'data-testid': 'record-medication-name-input' } }}
                  />
                )}
              />
              <div className="row">
                <Controller
                  name="dosage"
                  control={form.control}
                  rules={{ required: 'Dosage is required' }}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      label="Dosage"
                      fullWidth
                      error={fieldState.invalid}
                      helperText={fieldState.error?.message}
                      slotProps={{ htmlInput: { 'data-testid': 'record-dosage-input' } }}
                    />
                  )}
                />
                <Controller
                  name="durationDays"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      type="number"
                      label="Days (optional)"
                      fullWidth
                      error={fieldState.invalid}
                      helperText={fieldState.error?.message}
                      slotProps={{ htmlInput: { 'data-testid': 'record-duration-input', min: '1' } }}
                    />
                  )}
                />
              </div>
            </>
          )}

          {kind === 'note' && (
            <Controller
              name="text"
              control={form.control}
              rules={{ required: 'Write something' }}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Note"
                  fullWidth
                  multiline
                  minRows={3}
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  slotProps={{ htmlInput: { 'data-testid': 'record-note-input' } }}
                />
              )}
            />
          )}

          {rootError && (
            <Alert severity="error" data-testid="record-form-error">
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
            data-testid="save-record-button"
          >
            Save record
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
