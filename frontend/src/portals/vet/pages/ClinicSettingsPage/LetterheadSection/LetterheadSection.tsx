import './LetterheadSection.css';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import { errorMessage } from '../../../../../api/client';
import type { LetterheadResponse } from '../../../../../api/generated/documents';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { cssVars } from '../../../../../lib/cssVars';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getLetterheadLogoOptions,
  replaceLetterheadLogoMutation,
  saveLetterheadMutation,
} from '../../../../../api/generated/documents/@tanstack/react-query.gen';
import { MANUAL_REFRESH } from '../../../../../api/queryClient';
import { toObjectUrl } from '../../../../../lib/objectUrl';

type Values = {
  clinicName: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  accentColor: string;
  footer: string;
};

type Props = { clinicId: string; letterhead: LetterheadResponse; canEdit: boolean };

const HEX = /^#[0-9a-fA-F]{6}$/;
const FIELDS: {
  name: Exclude<keyof Values, 'address' | 'accentColor' | 'footer'>;
  label: string;
  required?: boolean;
}[] = [
  { name: 'clinicName', label: 'Name on documents', required: true },
  { name: 'phone', label: 'Phone' },
  { name: 'email', label: 'Email' },
  { name: 'website', label: 'Website' },
];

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

export function LetterheadSection({ clinicId, letterhead, canEdit }: Props) {
  const path = { clinic_id: clinicId };
  const save = useMutation(saveLetterheadMutation());
  const uploadLogo = useMutation(replaceLetterheadLogoMutation());
  const logo = useQuery({
    ...getLetterheadLogoOptions({ path }),
    enabled: letterhead.hasLogo,
    meta: MANUAL_REFRESH,
    select: toObjectUrl,
  });
  const form = useForm<Values>({ defaultValues: toValues(letterhead) });
  const input = useRef<HTMLInputElement | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const accent = form.watch('accentColor');
  const swatch = cssVars({ '--accent': HEX.test(accent) ? accent : '#1f6b62' });

  useEffect(() => {
    if (!form.formState.isDirty) form.reset(toValues(letterhead));
  }, [letterhead, form]);

  useSaveBarForm('letterhead', form, async (values) => {
    await save.mutateAsync({
      path,
      body: {
        clinicName: values.clinicName.trim(),
        addressLines: values.address
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, 4),
        phone: values.phone.trim(),
        email: values.email.trim(),
        website: values.website.trim(),
        accentColor: values.accentColor,
        footer: values.footer.trim(),
      },
    });
  });

  async function onLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setLogoError(null);
    try {
      await uploadLogo.mutateAsync({ path, body: { file } });
    } catch (err) {
      setLogoError(errorMessage(err, 'The logo could not be uploaded.'));
    }
  }

  return (
    <SettingsSection id="letterhead" title="Letterhead" className="letterhead-section">
      {!canEdit && <Alert severity="info">Only a clinic manager can change these.</Alert>}
      <Stack direction="row" className="logo-row">
        <Box className="logo" data-testid="letterhead-logo">
          {logo.data ? <Box component="img" src={logo.data} alt="Clinic logo" /> : <ImageIcon />}
        </Box>
        <Button
          variant="outlined"
          disabled={!canEdit || uploadLogo.isPending}
          onClick={() => input.current?.click()}
          data-testid="upload-logo-button"
        >
          {letterhead.hasLogo ? 'Replace logo' : 'Upload logo'}
        </Button>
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
      {logoError && <Alert severity="error">{logoError}</Alert>}
      {FIELDS.map((f) => (
        <Controller
          key={f.name}
          name={f.name}
          control={form.control}
          rules={f.required ? { required: `${f.label} is required` } : {}}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label={f.label}
              fullWidth
              disabled={!canEdit}
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{ htmlInput: { 'data-testid': `letterhead-${f.name}-input` } }}
            />
          )}
        />
      ))}
      <Controller
        name="address"
        control={form.control}
        render={({ field }) => (
          <TextField
            {...field}
            label="Address"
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
          rules={{ validate: (value) => HEX.test(value) || 'Use a colour like #1f6b62' }}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label="Accent colour"
              disabled={!canEdit}
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{ htmlInput: { 'data-testid': 'letterhead-accent-input' } }}
            />
          )}
        />
        <Box className="swatch" ref={swatch} aria-hidden />
      </Stack>
      <Controller
        name="footer"
        control={form.control}
        render={({ field }) => (
          <TextField
            {...field}
            label="Footer"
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
