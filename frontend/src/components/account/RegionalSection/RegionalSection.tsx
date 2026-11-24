import './RegionalSection.css';
import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { updateMeMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { updateSessionUser } from '../../../auth/store';
import { DATE_ORDERS } from '../../../lib/regional';
import { useSaveBarForm } from '../../../lib/saveBarForm';
import { SettingsSection } from '../../ui/SettingsSection';
import type { Props, Values } from './RegionalSection.types';
import { TIME_ZONES } from './RegionalSection.constants';
import { regionalField, toPreferencesBody, toValues } from './RegionalSection.helpers';
import { bodyResolver } from '../../../lib/bodyResolver';
import { zUpdateMeBody } from '../../../api/generated/zod.gen';

import { saveBarPopperProps } from '../../../lib/saveBarPopper';
export function RegionalSection({ preferences, defaultTimeZone }: Props) {
  const update = useMutation({ ...updateMeMutation(), onSuccess: updateSessionUser });
  const showsTimeZone = defaultTimeZone !== undefined;
  const form = useForm<Values>({
    values: toValues(preferences),
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(
      zUpdateMeBody,
      (values: Values) => toPreferencesBody(values, showsTimeZone),
      regionalField,
    ),
  });
  const zoneOptions = useMemo(() => ['', ...TIME_ZONES], []);

  useSaveBarForm('regional', form, async (values) => {
    await update.mutateAsync({ body: toPreferencesBody(values, showsTimeZone) });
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
              slotProps={{ listbox: { className: 'regional-zone-list' }, popper: saveBarPopperProps }}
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
