import './RegionalSection.css';
import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { updateMeMutation } from '../../api/generated/portal/@tanstack/react-query.gen';
import { updateSessionUser } from '../../auth/store';
import type { Me } from '../../api/generated/portal';
import { DATE_ORDERS, type DateOrder, type HourCycle } from '../../lib/regional';
import { useSaveBarForm } from '../../lib/saveBarForm';
import { SettingsSection } from '../SettingsSection';

type Props = {
  preferences: Me['preferences'];
  defaultTimeZone?: string | undefined;
};

type Values = { timeZone: string; dateOrder: DateOrder | ''; hourCycle: HourCycle | '' };

const TIME_ZONES = Intl.supportedValuesOf('timeZone');

function toValues(preferences: Me['preferences']): Values {
  return {
    timeZone: preferences.timeZone ?? '',
    dateOrder: preferences.dateOrder ?? '',
    hourCycle: preferences.hourCycle ?? '',
  };
}

export function RegionalSection({ preferences, defaultTimeZone }: Props) {
  const update = useMutation({ ...updateMeMutation(), onSuccess: updateSessionUser });
  const form = useForm<Values>({ defaultValues: toValues(preferences) });
  const zoneOptions = useMemo(() => ['', ...TIME_ZONES], []);
  const showsTimeZone = defaultTimeZone !== undefined;

  useEffect(() => {
    if (!form.formState.isDirty) form.reset(toValues(preferences));
  }, [preferences, form]);

  useSaveBarForm('regional', form, async (values) => {
    await update.mutateAsync({
      body: {
        preferences: {
          ...(showsTimeZone ? { timeZone: values.timeZone || null } : {}),
          dateOrder: values.dateOrder || null,
          hourCycle: values.hourCycle || null,
        },
      },
    });
  });

  return (
    <SettingsSection id="regional" title="Date and time" className="regional-section">
      {showsTimeZone && (
        <Controller
          name="timeZone"
          control={form.control}
          render={({ field }) => (
            <Autocomplete
              options={zoneOptions}
              value={field.value}
              disableClearable
              getOptionLabel={(zone) => zone || `Clinic time (${defaultTimeZone})`}
              onChange={(_, value) => field.onChange(value)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Time zone"
                  slotProps={{
                    htmlInput: { ...params.inputProps, 'data-testid': 'regional-timezone-input' },
                  }}
                />
              )}
            />
          )}
        />
      )}
      <Controller
        name="dateOrder"
        control={form.control}
        render={({ field }) => (
          <TextField
            {...field}
            select
            label="Date format"
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            data-testid="regional-date-select"
          >
            <MenuItem value="">Browser default</MenuItem>
            {DATE_ORDERS.map((order) => (
              <MenuItem key={order.value} value={order.value}>
                {order.example}
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      <Controller
        name="hourCycle"
        control={form.control}
        render={({ field }) => (
          <TextField
            {...field}
            select
            label="Clock"
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            data-testid="regional-clock-select"
          >
            <MenuItem value="">Browser default</MenuItem>
            <MenuItem value="h23">24-hour (14:30)</MenuItem>
            <MenuItem value="h12">12-hour (2:30 PM)</MenuItem>
          </TextField>
        )}
      />
      {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
    </SettingsSection>
  );
}
