import './GeneralSection.css';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ContentCopyIcon from '@mui/icons-material/ContentCopyOutlined';
import type { Clinic, UpdateClinicBody } from '../../../../../api/generated/portal';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zUpdateClinicBody } from '../../../../../api/generated/portal/zod.gen';

type Values = { name: string; address: string; timezone: string; slug: string };

type Props = {
  clinic: Clinic;
  canEdit: boolean;
  onSave: (patch: UpdateClinicBody) => Promise<void>;
};

const TIME_ZONES = Intl.supportedValuesOf('timeZone');
function toValues(clinic: Clinic): Values {
  return { name: clinic.name, address: clinic.address, timezone: clinic.timezone, slug: clinic.slug };
}

export function changedFields(before: Values, after: Values): UpdateClinicBody {
  const patch: UpdateClinicBody = {};
  if (after.name.trim() !== before.name) patch.name = after.name.trim();
  if (after.address.trim() !== before.address) patch.address = after.address.trim();
  if (after.timezone !== before.timezone) patch.timezone = after.timezone;
  if (after.slug !== before.slug) patch.slug = after.slug;
  return patch;
}

export function GeneralSection({ clinic, canEdit, onSave }: Props) {
  const form = useForm<Values>({
    defaultValues: toValues(clinic),
    resolver: bodyResolver(zUpdateClinicBody, (values) => ({
      name: values.name.trim(),
      address: values.address.trim(),
      timezone: values.timezone,
      slug: values.slug,
    })),
  });
  const [copied, setCopied] = useState(false);
  const slug = form.watch('slug');
  const portalUrl = `${window.location.origin}/portal/${clinic.slug}`;

  useEffect(() => {
    if (!form.formState.isDirty) form.reset(toValues(clinic));
  }, [clinic, form]);

  useSaveBarForm('general', form, async (values) => {
    const patch = changedFields(toValues(clinic), values);
    if (Object.keys(patch).length > 0) await onSave(patch);
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <SettingsSection id="general" title="Clinic" className="general-section">
      {!canEdit && <Alert severity="info">Only a clinic manager can change these.</Alert>}
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Name"
            fullWidth
            disabled={!canEdit}
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'clinic-name-input' } }}
          />
        )}
      />
      <Controller
        name="address"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Address"
            fullWidth
            disabled={!canEdit}
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'clinic-address-input' } }}
          />
        )}
      />
      <Controller
        name="timezone"
        control={form.control}
        render={({ field }) => (
          <Autocomplete
            options={TIME_ZONES}
            value={field.value}
            disableClearable
            disabled={!canEdit}
            onChange={(_, value) => field.onChange(value)}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Time zone"
                slotProps={{
                  htmlInput: { ...params.inputProps, 'data-testid': 'clinic-timezone-input' },
                }}
              />
            )}
          />
        )}
      />
      <Stack direction="row" className="portal-row">
        <Controller
          name="slug"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label="Owner portal address"
              className="slug"
              disabled={!canEdit}
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{
                htmlInput: { 'data-testid': 'clinic-slug-input' },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">{`${window.location.host}/portal/`}</InputAdornment>
                  ),
                },
              }}
            />
          )}
        />
        <Button
          variant="outlined"
          className="copy"
          startIcon={<ContentCopyIcon />}
          onClick={() => void copy()}
          disabled={slug !== clinic.slug}
          data-testid="copy-portal-link"
        >
          {copied ? 'Copied' : 'Copy link'}
        </Button>
      </Stack>
      {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
    </SettingsSection>
  );
}
