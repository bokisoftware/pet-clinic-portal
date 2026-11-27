import { UploadSheet } from '../../../../../components/uploads/UploadSheet';
import './LetterheadSection.css';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { cssVars } from '../../../../../lib/cssVars';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getLetterheadLogoOptions,
  saveLetterheadMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';
import { useObjectUrl } from '../../../../../lib/useObjectUrl';
import type { Values, Props } from './LetterheadSection.types';
import { DEFAULT_ACCENT, FIELDS, LOGO_MAX_BYTES } from './LetterheadSection.constants';
import { isAccent, letterheadField, toLetterheadBody, toValues } from './LetterheadSection.helpers';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zLetterheadBody } from '../../../../../api/generated/zod.gen';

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
  const accent = useWatch({ control: form.control, name: 'accentColor' });
  const swatch = cssVars({ '--accent': isAccent(accent) ? accent : DEFAULT_ACCENT });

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
              label="Accent colour"
              disabled={!canEdit}
              error={fieldState.invalid}
              helperText={fieldState.error?.message ?? `Like ${DEFAULT_ACCENT}`}
              slotProps={{ htmlInput: { 'data-testid': 'letterhead-accent-input' } }}
            />
          )}
        />
        <Box className="swatch" ref={swatch} aria-hidden />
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
