import './HoursSection.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import type { Values, Props } from './HoursSection.types';
import {
  DAYS,
  DAY_LABEL,
  hoursField,
  hoursValuesOf,
  OPENING_HOURS_FORM,
  toOpeningHours,
} from '../../../../../lib/openingHours';
import { bodyResolver } from '../../../../../lib/bodyResolver';

export function HoursSection({ clinic, canEdit, onSave }: Props) {
  const form = useForm<Values>({
    values: hoursValuesOf(clinic.openingHours),
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(OPENING_HOURS_FORM, toOpeningHours, hoursField('')),
  });

  const week = useWatch({ control: form.control });

  useSaveBarForm('hours', form, async (values) => onSave({ openingHours: toOpeningHours(values) }));

  return (
    <SettingsSection id="hours" title="Opening hours">
      <Stack className="hours-section">
        {DAYS.map((day) => {
          const label = DAY_LABEL[day];
          const open = week[day]?.open === true;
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
