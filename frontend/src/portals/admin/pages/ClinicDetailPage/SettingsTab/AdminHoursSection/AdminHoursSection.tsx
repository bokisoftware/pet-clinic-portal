import './AdminHoursSection.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { toOpeningHours } from '../../../../../../components/ClinicFormDialog/ClinicFormDialog.helpers';
import { SettingsSection } from '../../../../../../components/SettingsSection';
import { useSaveBarForm } from '../../../../../../lib/saveBarForm';
import { useMutation } from '@tanstack/react-query';
import { updateClinicMutation } from '../../../../../../api/generated/@tanstack/react-query.gen';
import type { HoursValues, Props } from './AdminHoursSection.types';
import { DAYS } from './AdminHoursSection.constants';
import { hoursOf } from './AdminHoursSection.helpers';

export function AdminHoursSection({ clinic }: Props) {
  const update = useMutation(updateClinicMutation());
  const form = useForm<HoursValues>({ values: hoursOf(clinic), resetOptions: { keepDirtyValues: true } });
  const rootError = form.formState.errors.root?.message;
  const hours = form.watch('hours');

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
