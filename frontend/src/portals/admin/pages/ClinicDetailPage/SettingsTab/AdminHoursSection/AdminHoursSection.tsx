import { PickerField } from '../../../../../../components/ui/PickerField';
import './AdminHoursSection.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Typography from '@mui/material/Typography';
import {
  DAYS,
  DAY_LABEL,
  hoursField,
  OPENING_HOURS_FORM,
  toOpeningHours,
} from '../../../../../../utils/openingHours';
import { bodyResolver } from '../../../../../../lib/bodyResolver';
import { SettingsSection } from '../../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../../lib/saveBarForm';
import { useMutation } from '@tanstack/react-query';
import { updateClinicMutation } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { Clinic } from '../../../../../../api/generated';
import type { HoursValues as WeekValues } from '../../../../../../utils/openingHours';
import { hoursValuesOf } from '../../../../../../utils/openingHours';

function hoursOf(clinic: Clinic): HoursValues {
  return { hours: hoursValuesOf(clinic.openingHours) };
}

export type HoursValues = { hours: WeekValues };

export type Props = { clinic: Clinic };

export function AdminHoursSection({ clinic }: Props) {
  const update = useMutation(updateClinicMutation());
  const form = useForm<HoursValues>({
    values: hoursOf(clinic),
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(
      OPENING_HOURS_FORM,
      (values: HoursValues) => toOpeningHours(values.hours),
      hoursField('hours.'),
    ),
  });
  const rootError = form.formState.errors.root?.message;
  const hours = useWatch({ control: form.control, name: 'hours' });

  useSaveBarForm(
    'hours',
    form,
    async (values) => {
      await update.mutateAsync({
        path: { id: clinic.id },
        body: { openingHours: toOpeningHours(values.hours) },
      });
    },
    (path) => (path.startsWith('openingHours') ? 'root' : undefined),
  );

  return (
    <SettingsSection id="hours" title="Opening hours">
      <List disablePadding className="admin-hours-section">
        {DAYS.map((day) => {
          const label = DAY_LABEL[day];
          const open = hours[day].open;
          return (
            <ListItem key={day} disableGutters className="day" data-testid={`settings-hours-${day}`}>
              <Typography variant="body2" className="day-name">
                {label}
              </Typography>
              <Controller
                name={`hours.${day}.open`}
                control={form.control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                    slotProps={{ input: { 'aria-label': `${label} open` } }}
                    data-testid={`hours-${day}-open-switch`}
                  />
                )}
              />
              {open ? (
                <Stack direction="row" className="times">
                  <Controller
                    name={`hours.${day}.from`}
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <PickerField
                        kind="time"
                        value={field.value}
                        onChange={field.onChange}
                        size="small"
                        ariaLabel={`${label} opens`}
                        testId={`hours-${day}-from-input`}
                        error={fieldState.invalid}
                        helperText={fieldState.error?.message}
                      />
                    )}
                  />
                  <Typography variant="body2" className="dash">
                    –
                  </Typography>
                  <Controller
                    name={`hours.${day}.to`}
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <PickerField
                        kind="time"
                        value={field.value}
                        onChange={field.onChange}
                        size="small"
                        ariaLabel={`${label} closes`}
                        testId={`hours-${day}-to-input`}
                        error={fieldState.invalid}
                        helperText={fieldState.error?.message}
                      />
                    )}
                  />
                </Stack>
              ) : (
                <Typography variant="body2" className="closed">
                  Closed
                </Typography>
              )}
            </ListItem>
          );
        })}
      </List>
      {rootError && (
        <Alert severity="error" data-testid="hours-settings-error">
          {rootError}
        </Alert>
      )}
    </SettingsSection>
  );
}
