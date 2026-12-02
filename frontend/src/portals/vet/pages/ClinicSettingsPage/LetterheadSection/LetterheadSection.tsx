import { UploadSheet } from '../../../../../components/files/UploadSheet';
import './LetterheadSection.css';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getLetterheadLogoOptions,
  saveLetterheadMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';
import { useObjectUrl } from '../../../../../hooks/useObjectUrl';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zLetterheadBody } from '../../../../../api/generated/zod.gen';
import type { LetterheadResponse } from '../../../../../api/generated';
import type { LetterheadBody } from '../../../../../api/generated';
import { firstField } from '../../../../../lib/bodyResolver';

const DEFAULT_ACCENT = zLetterheadBody.shape.accentColor.parse(undefined);

const FIELDS: LetterheadField[] = [
  { name: 'clinicName', label: 'Name on documents' },
  { name: 'phone', label: 'Phone' },
  { name: 'email', label: 'Email' },
  { name: 'website', label: 'Website' },
];

const LOGO_MAX_BYTES = 5 * 1024 * 1024;

function toValues(letterhead: LetterheadResponse): Values {
  return {
    clinicName: letterhead.clinicName,
    address: (letterhead.addressLines ?? []).join('\n'),
    phone: letterhead.phone,
    email: letterhead.email,
    website: letterhead.website,
    accentColor: letterhead.accentColor,
    footer: letterhead.footer,
  };
}

function toLetterheadBody(values: Values): LetterheadBody {
  return {
    clinicName: values.clinicName.trim(),
    addressLines: values.address
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    phone: values.phone.trim(),
    email: values.email.trim(),
    website: values.website.trim(),
    accentColor: values.accentColor,
    footer: values.footer.trim(),
  };
}

function letterheadField(path: readonly PropertyKey[], values: Values): string | undefined {
  return path[0] === 'addressLines' ? 'address' : firstField(path, values);
}

function isAccent(value: string): boolean {
  return zLetterheadBody.shape.accentColor.safeParse(value).success;
}

export type Values = {
  clinicName: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  accentColor: string;
  footer: string;
};

export type Props = { clinicId: string; letterhead: LetterheadResponse; canEdit: boolean };

type LetterheadField = {
  name: Exclude<keyof Values, 'address' | 'accentColor' | 'footer'>;
  label: string;
};

export function LetterheadSection({ clinicId, letterhead, canEdit }: Props) {
  const path = { clinic_id: clinicId };
  const save = useMutation(saveLetterheadMutation());
  const logo = useQuery({
    ...getLetterheadLogoOptions({ path }),
    enabled: letterhead.hasLogo,
    meta: MANUAL_REFRESH,
  });
  const logoUrl = useObjectUrl(logo.data);
  const form = useForm<Values>({
    values: toValues(letterhead),
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(zLetterheadBody, toLetterheadBody, letterheadField),
  });
  const [uploading, setUploading] = useState(false);

  useSaveBarForm('letterhead', form, async (values) => {
    await save.mutateAsync({ path, body: toLetterheadBody(values) });
  });

  return (
    <SettingsSection id="letterhead" title="Letterhead" className="letterhead-section">
      {!canEdit && <Alert severity="info">Only a clinic manager can change these.</Alert>}
      <Stack direction="row" className="logo-row">
        <Box className="logo" data-testid="letterhead-logo">
          {logoUrl ? <Box component="img" src={logoUrl} alt="Clinic logo" /> : <ImageIcon />}
        </Box>
        <Button
          variant="outlined"
          disabled={!canEdit}
          onClick={() => setUploading(true)}
          data-testid="upload-logo-button"
        >
          {letterhead.hasLogo ? 'Replace logo' : 'Upload logo'}
        </Button>
        <UploadSheet
          open={uploading}
          title="Clinic logo"
          endpoint={`/api/documents/clinics/${clinicId}/letterhead/logo`}
          method="PUT"
          accept="image/png,image/jpeg"
          maxBytes={LOGO_MAX_BYTES}
          onClose={() => setUploading(false)}
        />
      </Stack>
      {FIELDS.map((spec) => (
        <Controller
          key={spec.name}
          name={spec.name}
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label={spec.label}
              fullWidth
              disabled={!canEdit}
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{ htmlInput: { 'data-testid': `letterhead-${spec.name}-input` } }}
            />
          )}
        />
      ))}
      <Controller
        name="address"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Address"
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            multiline
            minRows={2}
            fullWidth
            disabled={!canEdit}
            slotProps={{ htmlInput: { 'data-testid': 'letterhead-address-input' } }}
          />
        )}
      />
      <Stack direction="row" className="accent-row">
        <Controller
          name="accentColor"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              value={isAccent(field.value) ? field.value : DEFAULT_ACCENT}
              type="color"
              label="Accent colour"
              className="accent-field"
              disabled={!canEdit}
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{ htmlInput: { 'data-testid': 'letterhead-accent-input' } }}
            />
          )}
        />
      </Stack>
      <Controller
        name="footer"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Footer"
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            fullWidth
            disabled={!canEdit}
            slotProps={{ htmlInput: { 'data-testid': 'letterhead-footer-input' } }}
          />
        )}
      />
      {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
    </SettingsSection>
  );
}
