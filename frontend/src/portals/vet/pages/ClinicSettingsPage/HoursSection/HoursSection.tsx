import './HoursSection.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { Clinic, OpeningHours, UpdateClinicBody } from '../../../../../api/generated/portal';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';

export const WEEK = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
] as const;

type Day = (typeof WEEK)[number][0];
type DayValues = { open: boolean; from: string; to: string };
type Values = Record<Day, DayValues>;

const DEFAULT_SPAN = { from: '09:00', to: '17:00' };

export function toHoursValues(hours: OpeningHours): Values {
  const values = {} as Values;
  for (const [day] of WEEK) {
    const span = hours[day];
    values[day] = span ? { open: true, from: span.open, to: span.close } : { open: false, ...DEFAULT_SPAN };
  }
  return values;
}

export function toOpeningHours(values: Values): OpeningHours {
  const hours = {} as OpeningHours;
  for (const [day] of WEEK) {
    const value = values[day];
    hours[day] = value.open ? { open: value.from, close: value.to } : null;
  }
  return hours;
}

type Props = { clinic: Clinic; canEdit: boolean; onSave: (patch: UpdateClinicBody) => Promise<void> };

export function HoursSection({ clinic, canEdit, onSave }: Props) {
  const form = useForm<Values>({ defaultValues: toHoursValues(clinic.openingHours) });

  useEffect(() => {
    if (!form.formState.isDirty) form.reset(toHoursValues(clinic.openingHours));
  }, [clinic, form]);

  useSaveBarForm('hours', form, async (values) => onSave({ openingHours: toOpeningHours(values) }));

  return (
    <SettingsSection id="hours" title="Opening hours">
      <Stack className="hours-section">
        {WEEK.map(([day, label]) => {
          const open = form.watch(`${day}.open`);
          return (
            <Stack direction="row" key={day} className="day" data-testid={`hours-${day}`}>
              <Typography className="day-name">{label}</Typography>
              <Controller
                name={`${day}.open`}
                control={form.control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    disabled={!canEdit}
                    onChange={(event) => field.onChange(event.target.checked)}
                    slotProps={{ input: { 'aria-label': `${label} open` } }}
                    data-testid={`hours-${day}-open`}
                  />
                )}
              />
              {open ? (
                <Stack direction="row" className="span">
                  <Controller
                    name={`${day}.from`}
                    control={form.control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        type="time"
                        hiddenLabel
                        size="small"
                        disabled={!canEdit}
                        slotProps={{ htmlInput: { 'aria-label': `${label} opens`, step: 900 } }}
                      />
                    )}
                  />
                  <Typography className="dash">–</Typography>
                  <Controller
                    name={`${day}.to`}
                    control={form.control}
                    rules={{
                      validate: (to, values) =>
                        !values[day].open || to > values[day].from || 'Closes before it opens',
                    }}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        type="time"
                        hiddenLabel
                        size="small"
                        disabled={!canEdit}
                        error={fieldState.invalid}
                        helperText={fieldState.error?.message}
                        slotProps={{ htmlInput: { 'aria-label': `${label} closes`, step: 900 } }}
                      />
                    )}
                  />
                </Stack>
              ) : (
                <Typography className="closed">Closed</Typography>
              )}
            </Stack>
          );
        })}
        {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
      </Stack>
    </SettingsSection>
  );
}
