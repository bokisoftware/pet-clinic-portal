import { useEffect } from 'react'
import './AddVetRecordDialog.css'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import DeleteIcon from '@mui/icons-material/Delete'
import { ApiError, fieldErrorsOf } from '../../../../../api/client'
import { nowLocalInput } from '../../../../../api/format'
import type { CreateRecordInput, RecordKind } from '../../../../../api/types'

export type VetRecordValues = {
  kind: RecordKind
  occurredAt: string
  kg: string
  vaccine: string
  nextDueAt: string
  name: string
  dosage: string
  durationDays: string
  diagnosis: string
  medications: { name: string; dosage: string; durationDays: string }[]
  followUpAt: string
  text: string
}

type Props = { open: boolean; onSubmit: (body: CreateRecordInput) => Promise<void>; onClose: () => void }

export function toVetRecordInput(v: VetRecordValues): CreateRecordInput {
  const occurredAt = new Date(v.occurredAt).toISOString()
  switch (v.kind) {
    case 'weight':
      return { kind: 'weight', occurredAt, data: { kg: Number(v.kg) } }
    case 'vaccination': {
      const data: { vaccine: string; nextDueAt?: string } = { vaccine: v.vaccine.trim() }
      if (v.nextDueAt) data.nextDueAt = v.nextDueAt
      return { kind: 'vaccination', occurredAt, data }
    }
    case 'medication': {
      const data: { name: string; dosage: string; durationDays?: number } = {
        name: v.name.trim(),
        dosage: v.dosage.trim(),
      }
      if (v.durationDays) data.durationDays = Number(v.durationDays)
      return { kind: 'medication', occurredAt, data }
    }
    case 'visit': {
      const data: {
        diagnosis: string
        medications: { name: string; dosage: string; durationDays?: number }[]
        followUpAt?: string
      } = {
        diagnosis: v.diagnosis.trim(),
        medications: v.medications.map((m) =>
          m.durationDays
            ? { name: m.name.trim(), dosage: m.dosage.trim(), durationDays: Number(m.durationDays) }
            : { name: m.name.trim(), dosage: m.dosage.trim() },
        ),
      }
      if (v.followUpAt) data.followUpAt = v.followUpAt
      return { kind: 'visit', occurredAt, data }
    }
    default:
      return { kind: 'note', occurredAt, data: { text: v.text.trim() } }
  }
}

const emptyValues = (): VetRecordValues => ({
  kind: 'vaccination',
  occurredAt: nowLocalInput(),
  kg: '',
  vaccine: '',
  nextDueAt: '',
  name: '',
  dosage: '',
  durationDays: '',
  diagnosis: '',
  medications: [],
  followUpAt: '',
  text: '',
})

export function AddVetRecordDialog({ open, onSubmit, onClose }: Props) {
  const form = useForm<VetRecordValues>({ defaultValues: emptyValues() })
  const medications = useFieldArray({ control: form.control, name: 'medications' })
  const kind = form.watch('kind')
  const rootError = form.formState.errors.root?.message

  useEffect(() => {
    if (open) form.setValue('occurredAt', nowLocalInput())
  }, [open, form])

  async function submit(values: VetRecordValues) {
    try {
      await onSubmit(toVetRecordInput(values))
      form.reset({ ...emptyValues(), kind: values.kind })
      onClose()
    } catch (err) {
      const details = fieldErrorsOf(err)
      if (details.length === 0)
        form.setError('root', {
          message: err instanceof ApiError ? err.message : 'Saving failed. Try again.',
        })
      else form.setError('root', { message: details.map((d) => `${d.path}: ${d.message}`).join('; ') })
    }
  }

  const text = (
    name: keyof VetRecordValues,
    label: string,
    testId: string,
    extra: Record<string, unknown> = {},
    required = true,
  ) => (
    <Controller
      name={name}
      control={form.control}
      rules={required ? { required: `${label} is required` } : {}}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          value={typeof field.value === 'string' ? field.value : ''}
          label={label}
          fullWidth
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{
            inputLabel: extra['type'] ? { shrink: true } : {},
            htmlInput: { 'data-testid': testId, ...extra },
          }}
          {...(extra['type'] ? { type: String(extra['type']) } : {})}
        />
      )}
    />
  )

  return (
    <Dialog
      className="add-vet-record-dialog"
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
                  <option value="vaccination">Vaccination</option>
                  <option value="visit">Visit</option>
                  <option value="weight">Weight</option>
                  <option value="medication">Medication</option>
                  <option value="note">Note</option>
                </TextField>
              )}
            />
            {text('occurredAt', 'When', 'record-occurred-at-input', { type: 'datetime-local' })}
          </div>

          {kind === 'weight' &&
            text('kg', 'Weight (kg)', 'record-kg-input', { type: 'number', step: '0.1', min: '0' })}
          {kind === 'vaccination' && (
            <div className="row">
              {text('vaccine', 'Vaccine', 'record-vaccine-input')}
              {text('nextDueAt', 'Next due', 'record-next-due-input', { type: 'date' }, false)}
            </div>
          )}
          {kind === 'medication' && (
            <>
              {text('name', 'Medication', 'record-medication-name-input')}
              <div className="row">
                {text('dosage', 'Dosage', 'record-dosage-input')}
                {text('durationDays', 'Days', 'record-duration-input', { type: 'number', min: '1' }, false)}
              </div>
            </>
          )}
          {kind === 'visit' && (
            <>
              {text('diagnosis', 'Diagnosis', 'record-diagnosis-input')}
              <div className="medications" data-testid="visit-medications">
                {medications.fields.map((m, i) => (
                  <div className="medication" key={m.id} data-testid="visit-medication-row">
                    <Controller
                      name={`medications.${i}.name`}
                      control={form.control}
                      rules={{ required: 'Required' }}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          label="Medication"
                          error={fieldState.invalid}
                          slotProps={{ htmlInput: { 'data-testid': 'visit-medication-name-input' } }}
                        />
                      )}
                    />
                    <Controller
                      name={`medications.${i}.dosage`}
                      control={form.control}
                      rules={{ required: 'Required' }}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          label="Dosage"
                          error={fieldState.invalid}
                          slotProps={{ htmlInput: { 'data-testid': 'visit-medication-dosage-input' } }}
                        />
                      )}
                    />
                    <Controller
                      name={`medications.${i}.durationDays`}
                      control={form.control}
                      rules={{ validate: (v) => !v || Number(v) >= 1 || 'Days ≥ 1' }}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          type="number"
                          label="Days"
                          error={fieldState.invalid}
                          slotProps={{
                            htmlInput: { 'data-testid': 'visit-medication-days-input', min: '1' },
                          }}
                        />
                      )}
                    />
                    <IconButton
                      aria-label="Remove medication"
                      onClick={() => medications.remove(i)}
                      data-testid="remove-medication-button"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </div>
                ))}
                <Button
                  size="small"
                  onClick={() => medications.append({ name: '', dosage: '', durationDays: '' })}
                  data-testid="add-medication-button"
                >
                  Add medication
                </Button>
              </div>
              {text('followUpAt', 'Follow-up', 'record-follow-up-input', { type: 'date' }, false)}
            </>
          )}
          {kind === 'note' && text('text', 'Note', 'record-note-input')}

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
