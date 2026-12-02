import './AdminGeneralSection.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import { SettingsSection } from '../../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../../lib/saveBarForm';
import { FormTextField } from '../../../../../../components/ui/FormTextField';
import { useMutation } from '@tanstack/react-query';
import { updateClinicMutation } from '../../../../../../api/generated/@tanstack/react-query.gen';
import { bodyResolver } from '../../../../../../lib/bodyResolver';
import { zUpdateClinicBody } from '../../../../../../api/generated/zod.gen';
import type { Clinic } from '../../../../../../api/generated';
import type { UpdateClinicBody } from '../../../../../../api/generated';

const TIME_ZONES = timeZones();

function generalValuesOf(clinic: Clinic): GeneralValues {
  return { name: clinic.name, slug: clinic.slug, address: clinic.address, timezone: clinic.timezone };
}

export function toGeneralInput(values: GeneralValues): UpdateClinicBody {
  return {
    name: values.name.trim(),
    slug: values.slug.trim().toLowerCase(),
    address: values.address.trim(),
    timezone: values.timezone.trim(),
  };
}

function timeZones(): string[] {
  try {
    return Intl.supportedValuesOf('timeZone');
  } catch {
    return [];
  }
}

export type Props = { clinic: Clinic };

export type GeneralValues = { name: string; slug: string; address: string; timezone: string };

export function AdminGeneralSection({ clinic }: Props) {
  const update = useMutation(updateClinicMutation());
  const form = useForm<GeneralValues>({
    values: generalValuesOf(clinic),
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(zUpdateClinicBody, toGeneralInput),
  });
  const rootError = form.formState.errors.root?.message;

  useSaveBarForm('general', form, async (values) => {
    await update.mutateAsync({ path: { id: clinic.id }, body: toGeneralInput(values) });
  });

  return (
    <SettingsSection id="general" title="General">
      <div className="admin-general-section">
        <FormTextField control={form.control} name="name" label="Name" testId="clinic-name-input" />
        <Controller
          name="slug"
          control={form.control}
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
        <FormTextField control={form.control} name="address" label="Address" testId="clinic-address-input" />
        <Controller
          name="timezone"
          control={form.control}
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
