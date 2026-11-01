import { useEffect, useState } from 'react'
import './RecordFormDialog.css'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Alert from '@mui/material/Alert'
import IconButton from '@mui/material/IconButton'
import DeleteIcon from '@mui/icons-material/Delete'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import { ApiError, fieldErrorsOf } from '../../api/client'
import { nowLocalInput } from '../../api/format'
import type { CreateRecordInput, PetSpecies, RecordKind } from '../../api/types'
import type { NoteFormat } from '../../api/hooks/useRecords'
import { RECORD_KIND_LABEL } from '../../lib/records'
import { MedicationField } from '../MedicationField'
import { RefineNotePanel } from '../RefineNotePanel'
import { FormSheet } from '../FormSheet'

export type RecordFormValues = {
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
  test: string
  result: string
  unit: string
  referenceRange: string
  flag: '' | 'low' | 'normal' | 'high'
  modality: 'xray' | 'ultrasound' | 'ct' | 'mri' | 'other'
  region: string
  findings: string
  procedure: string
  notes: string
  substance: string
  reaction: string
  severity: 'mild' | 'moderate' | 'severe'
}

type Props = {
  open: boolean
  kinds: readonly RecordKind[]
  onSubmit: (body: CreateRecordInput) => Promise<void>
  onClose: () => void
  onRefine?: ((notes: string, format: NoteFormat) => Promise<string>) | undefined
  species?: PetSpecies | undefined
}

type RefinableField = 'text' | 'findings' | 'notes'

const FIELD_FOR_PATH: Partial<Record<string, keyof RecordFormValues>> = {
  occurredAt: 'occurredAt',
  kg: 'kg',
  vaccine: 'vaccine',
  nextDueAt: 'nextDueAt',
  name: 'name',
  dosage: 'dosage',
  durationDays: 'durationDays',
  diagnosis: 'diagnosis',
  followUpAt: 'followUpAt',
  text: 'text',
  test: 'test',
  result: 'result',
  unit: 'unit',
  referenceRange: 'referenceRange',
  region: 'region',
  findings: 'findings',
  procedure: 'procedure',
  notes: 'notes',
  substance: 'substance',
  reaction: 'reaction',
}

export function toRecordInput(v: RecordFormValues): CreateRecordInput {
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
    case 'lab':
      return {
        kind: 'lab',
        occurredAt,
        data: {
          test: v.test.trim(),
          result: v.result.trim(),
          ...(v.unit.trim() ? { unit: v.unit.trim() } : {}),
          ...(v.referenceRange.trim() ? { referenceRange: v.referenceRange.trim() } : {}),
          ...(v.flag ? { flag: v.flag } : {}),
        },
      }
    case 'imaging':
      return {
        kind: 'imaging',
        occurredAt,
        data: { modality: v.modality, region: v.region.trim(), findings: v.findings.trim() },
      }
    case 'procedure':
      return {
        kind: 'procedure',
        occurredAt,
        data: { procedure: v.procedure.trim(), ...(v.notes.trim() ? { notes: v.notes.trim() } : {}) },
      }
    case 'allergy':
      return {
        kind: 'allergy',
        occurredAt,
        data: {
          substance: v.substance.trim(),
          severity: v.severity,
          ...(v.reaction.trim() ? { reaction: v.reaction.trim() } : {}),
        },
      }
    default:
      return { kind: 'note', occurredAt, data: { text: v.text.trim() } }
  }
}

const MODALITIES: { value: RecordFormValues['modality']; label: string }[] = [
  { value: 'xray', label: 'X-ray' },
  { value: 'ultrasound', label: 'Ultrasound' },
  { value: 'ct', label: 'CT' },
  { value: 'mri', label: 'MRI' },
  { value: 'other', label: 'Other' },
]

const emptyValues = (kind: RecordKind): RecordFormValues => ({
  kind,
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
  test: '',
  result: '',
  unit: '',
  referenceRange: '',
  flag: '',
  modality: 'xray',
  region: '',
  findings: '',
  procedure: '',
  notes: '',
  substance: '',
  reaction: '',
  severity: 'moderate',
})

export function RecordFormDialog({ open, kinds, onSubmit, onClose, onRefine, species }: Props) {
  const form = useForm<RecordFormValues>({ defaultValues: emptyValues(kinds[0] ?? 'note') })
  const medications = useFieldArray({ control: form.control, name: 'medications' })
  const kind = form.watch('kind')
  const rootError = form.formState.errors.root?.message
  const [refining, setRefining] = useState<RefinableField | null>(null)

  useEffect(() => {
    if (open) form.setValue('occurredAt', nowLocalInput())
    setRefining(null)
  }, [open, form])

  useEffect(() => {
    setRefining(null)
  }, [kind])

  const refineFor = (name: RefinableField) => {
    if (!onRefine) return null
    const value = form.getValues(name)
    if (refining === name)
      return (
        <RefineNotePanel
          source={value}
          refine={onRefine}
          onAccept={(refined) => {
            form.setValue(name, refined, { shouldDirty: true, shouldValidate: true })
            setRefining(null)
          }}
          onClose={() => setRefining(null)}
        />
      )
    return (
      <Button
        className="refine-button"
        size="small"
        startIcon={<AutoAwesomeIcon />}
        disabled={!form.watch(name).trim()}
        onClick={() => setRefining(name)}
        data-testid="refine-with-ai-button"
      >
        Refine with AI
      </Button>
    )
  }

  async function submit(values: RecordFormValues) {
    try {
      await onSubmit(toRecordInput(values))
      form.reset(emptyValues(values.kind))
      onClose()
    } catch (err) {
      const details = fieldErrorsOf(err)
      let shown = false
      for (const detail of details) {
        const field = FIELD_FOR_PATH[detail.path]
        if (field) {
          form.setError(field, { message: detail.message })
          shown = true
        }
      }
      if (!shown)
        form.setError('root', {
          message:
            err instanceof ApiError && details.length === 0
              ? err.message
              : 'Saving failed. Check the fields and try again.',
        })
    }
  }

  const text = (
    name: keyof RecordFormValues,
    label: string,
    testId: string,
    extra: Record<string, unknown> = {},
    required = true,
    validate?: (value: string) => true | string,
  ) => (
    <Controller
      name={name}
      control={form.control}
      rules={{
        ...(required ? { required: `${label} is required` } : {}),
        ...(validate
          ? { validate: (value: unknown) => validate(typeof value === 'string' ? value : '') }
          : {}),
      }}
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

  const choice = (
    name: 'flag' | 'modality' | 'severity',
    label: string,
    testId: string,
    options: { value: string; label: string }[],
  ) => (
    <Controller
      name={name}
      control={form.control}
      render={({ field }) => (
        <TextField
          {...field}
          select
          label={label}
          fullWidth
          slotProps={{
            select: { native: true },
            inputLabel: { shrink: true },
            htmlInput: { 'data-testid': testId },
          }}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </TextField>
      )}
    />
  )

  return (
    <FormSheet
      className="record-form-dialog"
      open={open}
      onClose={onClose}
      maxWidth="sm"
      title="Add a record"
      onSubmit={form.handleSubmit(submit)}
      submitLabel="Save record"
      submitting={form.formState.isSubmitting}
      submitTestId="save-record-button"
      testId="add-record-dialog"
    >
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
              {kinds.map((option) => (
                <option key={option} value={option}>
                  {RECORD_KIND_LABEL[option]}
                </option>
              ))}
            </TextField>
          )}
        />
        {text('occurredAt', 'When', 'record-occurred-at-input', { type: 'datetime-local' })}
      </div>

      {kind === 'weight' &&
        text(
          'kg',
          'Weight (kg)',
          'record-kg-input',
          { type: 'number', step: '0.1', min: '0' },
          true,
          (value) => (Number(value) > 0 ? true : 'Must be above 0'),
        )}
      {kind === 'vaccination' && (
        <div className="row">
          {text('vaccine', 'Vaccine', 'record-vaccine-input')}
          {text('nextDueAt', 'Next due', 'record-next-due-input', { type: 'date' }, false)}
        </div>
      )}
      {kind === 'medication' && (
        <>
          <Controller
            name="name"
            control={form.control}
            rules={{ required: 'Medication is required' }}
            render={({ field, fieldState }) => (
              <MedicationField
                value={field.value}
                onChange={field.onChange}
                label="Medication"
                testId="record-medication-name-input"
                species={species}
                error={fieldState.error?.message}
              />
            )}
          />
          <div className="row">
            {text('dosage', 'Dosage', 'record-dosage-input')}
            {text(
              'durationDays',
              'Days (optional)',
              'record-duration-input',
              { type: 'number', min: '1' },
              false,
            )}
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
                    <MedicationField
                      value={field.value}
                      onChange={field.onChange}
                      label="Medication"
                      testId="visit-medication-name-input"
                      species={species}
                      error={fieldState.error ? ' ' : undefined}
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
      {kind === 'note' && (
        <>
          {text('text', 'Note', 'record-note-input')}
          {refineFor('text')}
        </>
      )}
      {kind === 'lab' && (
        <>
          <div className="row">
            {text('test', 'Test', 'record-lab-test-input')}
            {text('result', 'Result', 'record-lab-result-input')}
          </div>
          <div className="row">
            {text('unit', 'Unit', 'record-lab-unit-input', {}, false)}
            {text('referenceRange', 'Reference range', 'record-lab-range-input', {}, false)}
            {choice('flag', 'Flag', 'record-lab-flag-select', [
              { value: '', label: '—' },
              { value: 'low', label: 'Low' },
              { value: 'normal', label: 'Normal' },
              { value: 'high', label: 'High' },
            ])}
          </div>
        </>
      )}
      {kind === 'imaging' && (
        <>
          <div className="row">
            {choice('modality', 'Modality', 'record-imaging-modality-select', MODALITIES)}
            {text('region', 'Region', 'record-imaging-region-input')}
          </div>
          {text('findings', 'Findings', 'record-imaging-findings-input')}
          {refineFor('findings')}
        </>
      )}
      {kind === 'procedure' && (
        <>
          {text('procedure', 'Procedure', 'record-procedure-input')}
          {text('notes', 'Notes', 'record-procedure-notes-input', {}, false)}
          {refineFor('notes')}
        </>
      )}
      {kind === 'allergy' && (
        <>
          <div className="row">
            {text('substance', 'Substance', 'record-allergy-substance-input')}
            {choice('severity', 'Severity', 'record-allergy-severity-select', [
              { value: 'mild', label: 'Mild' },
              { value: 'moderate', label: 'Moderate' },
              { value: 'severe', label: 'Severe' },
            ])}
          </div>
          {text('reaction', 'Reaction', 'record-allergy-reaction-input', {}, false)}
        </>
      )}

      {rootError && (
        <Alert severity="error" data-testid="record-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  )
}
