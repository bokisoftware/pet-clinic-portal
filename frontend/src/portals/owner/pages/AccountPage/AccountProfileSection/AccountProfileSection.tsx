import './AccountProfileSection.css';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { errorMessage, fieldErrorsOf } from '../../../../../api/client';
import type { Me } from '../../../../../api/generated/portal';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { useSaveBarSection } from '../../../../../lib/saveBar';
import { useMutation } from '@tanstack/react-query';
import { updateMeMutation } from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { updateSessionUser } from '../../../../../auth/store';

type Props = { profile: Me };

type Values = { displayName: string; phone: string };
type Errors = Partial<Record<keyof Values, string>>;

function valuesOf(profile: Me): Values {
  return { displayName: profile.displayName, phone: profile.phone ?? '' };
}

export function AccountProfileSection({ profile }: Props) {
  const update = useMutation({ ...updateMeMutation(), onSuccess: updateSessionUser });
  const [saved, setSaved] = useState(() => valuesOf(profile));
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const dirty = values.displayName !== saved.displayName || values.phone !== saved.phone;

  useEffect(() => {
    const next = valuesOf(profile);
    setSaved(next);
    setValues(next);
  }, [profile]);

  async function save(): Promise<boolean> {
    const displayName = values.displayName.trim();
    const phone = values.phone.trim();
    const required: Errors = {};
    if (!displayName) required.displayName = 'Required';
    if (!phone) required.phone = 'Required';
    setErrors(required);
    setFailure(null);
    if (Object.keys(required).length > 0) return false;
    try {
      await update.mutateAsync({ body: { displayName, phone } });
      return true;
    } catch (err) {
      const fields: Errors = {};
      for (const detail of fieldErrorsOf(err)) {
        if (detail.path === 'displayName' || detail.path === 'phone') fields[detail.path] = detail.message;
      }
      setErrors(fields);
      if (Object.keys(fields).length === 0) {
        setFailure(errorMessage(err, 'Your profile could not be saved.'));
      }
      return false;
    }
  }

  function discard() {
    setValues(saved);
    setErrors({});
    setFailure(null);
  }

  useSaveBarSection('profile', { dirty, save, discard });

  function field(name: keyof Values, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  return (
    <SettingsSection id="profile" title="Profile">
      <Stack className="account-profile-section">
        <TextField
          label="Name"
          value={values.displayName}
          onChange={(event) => field('displayName', event.target.value)}
          error={Boolean(errors.displayName)}
          helperText={errors.displayName}
          autoComplete="name"
          slotProps={{ htmlInput: { 'data-testid': 'display-name-input', maxLength: 120 } }}
        />
        <TextField
          label="Phone"
          type="tel"
          value={values.phone}
          onChange={(event) => field('phone', event.target.value)}
          error={Boolean(errors.phone)}
          helperText={errors.phone}
          autoComplete="tel"
          slotProps={{ htmlInput: { 'data-testid': 'phone-input', maxLength: 40 } }}
        />
        <TextField
          label="Email"
          value={profile.email}
          disabled
          slotProps={{ htmlInput: { 'data-testid': 'account-email' } }}
        />
        {failure && (
          <Alert severity="error" data-testid="profile-error">
            {failure}
          </Alert>
        )}
      </Stack>
    </SettingsSection>
  );
}
