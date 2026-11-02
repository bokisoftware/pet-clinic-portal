import './AdminGeneralSection.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../../../../../api/client';
import { useUpdateClinic } from '../../../../../../api/hooks/useAdmin';
import type { Clinic } from '../../../../../../api/types';
import { SettingsSection } from '../../../../../../components/SettingsSection';
import { useSaveBarSection } from '../../../../../../lib/saveBar';
import { generalValuesOf, isGeneralField, timeZones, toGeneralInput, type GeneralValues } from './general';

const TIME_ZONES = timeZones();

type Props = { clinic: Clinic };

export function AdminGeneralSection({ clinic }: Props) {
  const update = useUpdateClinic();
  const form = useForm<GeneralValues>({ defaultValues: generalValuesOf(clinic) });
  const { isDirty } = form.formState;
  const rootError = form.formState.errors.root?.message;

  useEffect(() => {
    if (!form.formState.isDirty) form.reset(generalValuesOf(clinic));
  }, [clinic, form]);

  async function save(): Promise<boolean> {
    let saved = false;
    await form.handleSubmit(async (values) => {
      try {
        await update.mutateAsync({ id: clinic.id, body: toGeneralInput(values) });
        form.reset(values);
        saved = true;
      } catch (err) {
        const details = fieldErrorsOf(err);
        for (const d of details) if (isGeneralField(d.path)) form.setError(d.path, { message: d.message });
        if (!details.some((d) => isGeneralField(d.path)))
          form.setError('root', {
            message: errorMessage(err, SAVE_FAILED),
          });
      }
    })();
    return saved;
  }

  useSaveBarSection('general', { dirty: isDirty, save, discard: () => form.reset() });

  const text = (name: 'name' | 'address', label: string, testId: string) => (
    <Controller
      name={name}
      control={form.control}
      rules={{ required: `${label} is required` }}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          label={label}
          fullWidth
          error={fieldState.invalid}
          helperText={fieldState.error?.message}
          slotProps={{ htmlInput: { 'data-testid': testId } }}
        />
      )}
    />
  );

  return (
    <SettingsSection id="general" title="General">
      <div className="admin-general-section">
        {text('name', 'Name', 'clinic-name-input')}
        <Controller
          name="slug"
          control={form.control}
          rules={{
            required: 'Portal name is required',
            pattern: { value: /^[a-z0-9]+(-[a-z0-9]+)*$/i, message: 'Letters, digits and dashes only' },
          }}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label="Portal address"
              fullWidth
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{
                htmlInput: { 'data-testid': 'clinic-slug-input' },
                input: { startAdornment: <InputAdornment position="start">/portal/</InputAdornment> },
              }}
            />
          )}
        />
        {text('address', 'Address', 'clinic-address-input')}
        <Controller
          name="timezone"
          control={form.control}
          rules={{ required: 'Time zone is required' }}
          render={({ field, fieldState }) => (
            <Autocomplete
              options={TIME_ZONES.includes(field.value) ? TIME_ZONES : [field.value, ...TIME_ZONES]}
              value={field.value}
              onChange={(_, value) => field.onChange(value ?? '')}
              onBlur={field.onBlur}
              disableClearable
              autoHighlight
              renderInput={(params) => (
                <TextField
                  {...params}
                  inputRef={field.ref}
                  label="Time zone"
                  error={fieldState.invalid}
                  helperText={fieldState.error?.message}
                  inputProps={{ ...params.inputProps, 'data-testid': 'clinic-timezone-input' }}
                />
              )}
            />
          )}
        />
      </div>
      {rootError && (
        <Alert severity="error" data-testid="general-settings-error">
          {rootError}
        </Alert>
      )}
    </SettingsSection>
  );
}
