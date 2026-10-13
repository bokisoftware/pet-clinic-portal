import './ClinicFormDialog.css'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Alert from '@mui/material/Alert'
import Typography from '@mui/material/Typography'
import { ApiError, fieldErrorsOf } from '../../api/client'
import type { Clinic, CreateClinicInput, OpeningHours } from '../../api/types'

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
type Day = (typeof DAYS)[number]
const DAY_LABEL: Record<Day, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
}

export type HoursValue = { open: boolean; from: string; to: string }
export type ClinicFormValues = {
  slug: string
  name: string
  address: string
  timezone: string
  hours: Record<Day, HoursValue>
}

const DEFAULT_HOURS: Record<Day, HoursValue> = {
  mon: { open: true, from: '09:00', to: '17:00' },
  tue: { open: true, from: '09:00', to: '17:00' },
  wed: { open: true, from: '09:00', to: '17:00' },
  thu: { open: true, from: '09:00', to: '17:00' },
  fri: { open: true, from: '09:00', to: '17:00' },
  sat: { open: false, from: '09:00', to: '13:00' },
  sun: { open: false, from: '09:00', to: '13:00' },
}

export function toValues(clinic: Clinic | undefined): ClinicFormValues {
  const hours = { ...DEFAULT_HOURS }
  if (clinic) {
    for (const d of DAYS) {
      const h = clinic.openingHours[d]
      hours[d] = h ? { open: true, from: h.open, to: h.close } : { open: false, from: '09:00', to: '17:00' }
    }
  }
  return {
    slug: clinic?.slug ?? '',
    name: clinic?.name ?? '',
    address: clinic?.address ?? '',
    timezone: clinic?.timezone ?? 'Europe/Berlin',
    hours,
  }
}

export function toOpeningHours(hours: Record<Day, HoursValue>): OpeningHours {
  const out = {} as OpeningHours
  for (const d of DAYS) out[d] = hours[d].open ? { open: hours[d].from, close: hours[d].to } : null
  return out
}

export function toClinicInput(v: ClinicFormValues): CreateClinicInput {
  return {
    slug: v.slug.trim(),
    name: v.name.trim(),
    address: v.address.trim(),
    timezone: v.timezone.trim(),
    openingHours: toOpeningHours(v.hours),
  }
}

type Props = {
  open: boolean
  clinic?: Clinic
  /** Lets staff rename the portal (slug); admins creating a clinic always set it. */
  allowSlug?: boolean
  onSubmit: (body: CreateClinicInput) => Promise<void>
  onClose: () => void
}

// Create or edit a clinic. The slug is the owner-portal name; admins set it on create, staff may rename it (ADR 0009).
export function ClinicFormDialog({ open, clinic, allowSlug = false, onSubmit, onClose }: Props) {
  const form = useForm<ClinicFormValues>({ defaultValues: toValues(clinic) })
  const rootError = form.formState.errors.root?.message

  useEffect(() => {
    if (open) form.reset(toValues(clinic))
  }, [open, clinic, form])

  async function submit(values: ClinicFormValues) {
    try {
      await onSubmit(toClinicInput(values))
      onClose()
    } catch (err) {
      const details = fieldErrorsOf(err)
      for (const d of details) {
        const field = d.path.split('.')[0]
        if (field === 'slug' || field === 'name' || field === 'address' || field === 'timezone')
          form.setError(field, { message: d.message })
        else form.setError('root', { message: `${d.path}: ${d.message}` })
      }
      if (details.length === 0)
        form.setError('root', {
          message: err instanceof ApiError ? err.message : 'Saving failed. Try again.',
        })
    }
  }

  const text = (
    name: 'slug' | 'name' | 'address' | 'timezone',
    label: string,
    testId: string,
    disabled = false,
  ) => (
    <Controller
      name={name}
      control={form.control}
      rules={{ required: `${label} is required` }}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          label={label}
          fullWidth
          disabled={disabled}
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{ htmlInput: { 'data-testid': testId } }}
        />
      )}
    />
  )

  return (
    <Dialog
      className="clinic-form-dialog"
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      data-testid="clinic-form-dialog"
    >
      <form onSubmit={form.handleSubmit(submit)} noValidate>
        <DialogTitle>{clinic ? `Edit ${clinic.name}` : 'New clinic'}</DialogTitle>
        <DialogContent className="content">
          {text('name', 'Name', 'clinic-name-input')}
          <div className="row">
            {text('slug', 'Portal name (URL)', 'clinic-slug-input', clinic !== undefined && !allowSlug)}
            {text('timezone', 'Time zone (IANA)', 'clinic-timezone-input')}
          </div>
          {text('address', 'Address', 'clinic-address-input')}
          <Typography variant="subtitle2">Opening hours</Typography>
          <div className="hours">
            {DAYS.map((d) => (
              <div className="day" key={d} data-testid={`hours-${d}`}>
                <Controller
                  name={`hours.${d}.open`}
                  control={form.control}
                  render={({ field }) => (
                    <FormControlLabel
                      className="day-label"
                      label={DAY_LABEL[d]}
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={(e) => field.onChange(e.target.checked)}
                          data-testid={`hours-${d}-open-checkbox`}
                        />
                      }
                    />
                  )}
                />
                <Controller
                  name={`hours.${d}.from`}
                  control={form.control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      type="time"
                      size="small"
                      disabled={!form.watch(`hours.${d}.open`)}
                      slotProps={{ htmlInput: { 'data-testid': `hours-${d}-from-input` } }}
                    />
                  )}
                />
                <Controller
                  name={`hours.${d}.to`}
                  control={form.control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      type="time"
                      size="small"
                      disabled={!form.watch(`hours.${d}.open`)}
                      slotProps={{ htmlInput: { 'data-testid': `hours-${d}-to-input` } }}
                    />
                  )}
                />
              </div>
            ))}
          </div>
          {rootError && (
            <Alert severity="error" data-testid="clinic-form-error">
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
            data-testid="save-clinic-button"
          >
            {clinic ? 'Save' : 'Create clinic'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
