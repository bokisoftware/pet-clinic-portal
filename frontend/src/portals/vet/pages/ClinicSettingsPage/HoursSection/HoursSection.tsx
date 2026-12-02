import { PickerField } from '../../../../../components/ui/PickerField';
import './HoursSection.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import {
  DAYS,
  DAY_LABEL,
  hoursField,
  hoursValuesOf,
  OPENING_HOURS_FORM,
  toOpeningHours,
} from '../../../../../utils/openingHours';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import type { Clinic, UpdateClinicBody } from '../../../../../api/generated';
import type { HoursValues } from '../../../../../utils/openingHours';

export type Values = HoursValues;

export type Props = { clinic: Clinic; canEdit: boolean; onSave: (patch: UpdateClinicBody) => Promise<void> };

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
                      <PickerField
                        kind="time"
                        value={field.value}
                        onChange={field.onChange}
                        size="small"
                        ariaLabel={`${label} opens`}
                        disabled={!canEdit}
                      />
                    )}
                  />
                  <Typography className="dash">–</Typography>
                  <Controller
                    name={`${day}.to`}
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <PickerField
                        kind="time"
                        value={field.value}
                        onChange={field.onChange}
                        size="small"
                        ariaLabel={`${label} closes`}
                        disabled={!canEdit}
                        error={fieldState.invalid}
                        helperText={fieldState.error?.message}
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
