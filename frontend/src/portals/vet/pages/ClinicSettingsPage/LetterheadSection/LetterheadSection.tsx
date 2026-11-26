import { useUploadsAllowed } from '../../../../../lib/useUploadsAllowed';
import './LetterheadSection.css';
import { useRef, type ChangeEvent } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import { errorMessage } from '../../../../../api/problems';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { cssVars } from '../../../../../lib/cssVars';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getLetterheadLogoOptions,
  replaceLetterheadLogoMutation,
  saveLetterheadMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';
import { useObjectUrl } from '../../../../../lib/useObjectUrl';
import type { Values, Props } from './LetterheadSection.types';
import { DEFAULT_ACCENT, FIELDS } from './LetterheadSection.constants';
import { isAccent, letterheadField, toLetterheadBody, toValues } from './LetterheadSection.helpers';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zLetterheadBody } from '../../../../../api/generated/zod.gen';

export function LetterheadSection({ clinicId, letterhead, canEdit }: Props) {
  const uploadsAllowed = useUploadsAllowed();
  const path = { clinic_id: clinicId };
  const save = useMutation(saveLetterheadMutation());
  const uploadLogo = useMutation(replaceLetterheadLogoMutation());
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
  const input = useRef<HTMLInputElement | null>(null);
  const accent = useWatch({ control: form.control, name: 'accentColor' });
  const swatch = cssVars({ '--accent': isAccent(accent) ? accent : DEFAULT_ACCENT });

  useSaveBarForm('letterhead', form, async (values) => {
    await save.mutateAsync({ path, body: toLetterheadBody(values) });
  });

  function onLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) uploadLogo.mutate({ path, body: { file } });
  }

  return (
    <SettingsSection id="letterhead" title="Letterhead" className="letterhead-section">
      {!canEdit && <Alert severity="info">Only a clinic manager can change these.</Alert>}
      <Stack direction="row" className="logo-row">
        <Box className="logo" data-testid="letterhead-logo">
          {logoUrl ? <Box component="img" src={logoUrl} alt="Clinic logo" /> : <ImageIcon />}
        </Box>
        {uploadsAllowed && (
          <Button
            variant="outlined"
            disabled={!canEdit || uploadLogo.isPending}
            onClick={() => input.current?.click()}
            data-testid="upload-logo-button"
          >
            {letterhead.hasLogo ? 'Replace logo' : 'Upload logo'}
          </Button>
        )}
        <Box
          component="input"
          ref={input}
          type="file"
          accept="image/png,image/jpeg"
          className="file-input"
          aria-label="Logo file"
          onChange={(event: ChangeEvent<HTMLInputElement>) => void onLogo(event)}
          data-testid="logo-input"
        />
      </Stack>
      {uploadLogo.isError && (
        <Alert severity="error">{errorMessage(uploadLogo.error, 'The logo could not be uploaded.')}</Alert>
      )}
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
