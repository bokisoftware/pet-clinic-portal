import './AdminHoursSection.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../../../../../api/client';
import type { Clinic } from '../../../../../../api/generated/portal';
import {
  toOpeningHours,
  toValues,
  type ClinicFormValues,
} from '../../../../../../components/ClinicFormDialog/ClinicFormDialog';
import { SettingsSection } from '../../../../../../components/SettingsSection';
import { useSaveBarSection } from '../../../../../../lib/saveBar';
import { useMutation } from '@tanstack/react-query';
import { updateClinicMutation } from '../../../../../../api/generated/portal/@tanstack/react-query.gen';

const DAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const;

type HoursValues = Pick<ClinicFormValues, 'hours'>;

function hoursOf(clinic: Clinic): HoursValues {
  return { hours: toValues(clinic).hours };
}

type Props = { clinic: Clinic };

export function AdminHoursSection({ clinic }: Props) {
  const update = useMutation(updateClinicMutation());
  const form = useForm<HoursValues>({ defaultValues: hoursOf(clinic) });
  const { isDirty } = form.formState;
  const rootError = form.formState.errors.root?.message;
  const hours = form.watch('hours');

  useEffect(() => {
    if (!form.formState.isDirty) form.reset(hoursOf(clinic));
  }, [clinic, form]);

  async function save(): Promise<boolean> {
    let saved = false;
    await form.handleSubmit(async (values) => {
      try {
        await update.mutateAsync({
          path: { id: clinic.id },
          body: { openingHours: toOpeningHours(values.hours) },
        });
        form.reset(values);
        saved = true;
      } catch (err) {
        const detail = fieldErrorsOf(err)[0];
        form.setError('root', { message: detail?.message ?? errorMessage(err, SAVE_FAILED) });
      }
    })();
    return saved;
  }

  useSaveBarSection('hours', { dirty: isDirty, save, discard: () => form.reset() });

  return (
    <SettingsSection id="hours" title="Opening hours">
      <List disablePadding className="admin-hours-section">
        {DAYS.map((day) => {
          const open = hours[day.key].open;
          return (
            <ListItem key={day.key} disableGutters className="day" data-testid={`settings-hours-${day.key}`}>
              <Typography variant="body2" className="day-name">
                {day.label}
              </Typography>
              <Controller
                name={`hours.${day.key}.open`}
                control={form.control}
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                    slotProps={{ input: { 'aria-label': `${day.label} open` } }}
                    data-testid={`hours-${day.key}-open-switch`}
                  />
                )}
              />
              {open ? (
                <Stack direction="row" className="times">
                  <Controller
                    name={`hours.${day.key}.from`}
                    control={form.control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        type="time"
                        hiddenLabel
                        size="small"
                        slotProps={{
                          htmlInput: {
                            'aria-label': `${day.label} opens`,
                            'data-testid': `hours-${day.key}-from-input`,
                          },
                        }}
                      />
                    )}
                  />
                  <Typography variant="body2" className="dash">
                    –
                  </Typography>
                  <Controller
                    name={`hours.${day.key}.to`}
                    control={form.control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        type="time"
                        hiddenLabel
                        size="small"
                        slotProps={{
                          htmlInput: {
                            'aria-label': `${day.label} closes`,
                            'data-testid': `hours-${day.key}-to-input`,
                          },
                        }}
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
