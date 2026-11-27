import './AccountProfileSection.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { updateMeMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { zUpdateMeBody } from '../../../../../api/generated/zod.gen';
import { updateSessionUser } from '../../../../../auth/store';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import type { Props, Values } from './AccountProfileSection.types';
import { toProfileInput, valuesOf } from './AccountProfileSection.helpers';

export function AccountProfileSection({ profile }: Props) {
  const update = useMutation({ ...updateMeMutation(), onSuccess: updateSessionUser });
  const form = useForm<Values>({
    values: valuesOf(profile),
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(zUpdateMeBody, toProfileInput),
  });

  useSaveBarForm('profile', form, async (values) => {
    await update.mutateAsync({ body: toProfileInput(values) });
  });

  return (
    <SettingsSection id="profile" hideTitle title="Profile">
      <Stack className="account-profile-section">
        <Controller
          name="displayName"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label="Name"
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              autoComplete="name"
              slotProps={{ htmlInput: { 'data-testid': 'display-name-input' } }}
            />
          )}
        />
        <Controller
          name="phone"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              label="Phone"
              type="tel"
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              autoComplete="tel"
              slotProps={{ htmlInput: { 'data-testid': 'phone-input' } }}
            />
          )}
        />
        <TextField
          label="Email"
          value={profile.email}
          disabled
          slotProps={{ htmlInput: { 'data-testid': 'account-email' } }}
        />
        {form.formState.errors.root && (
          <Alert severity="error" data-testid="profile-error">
            {form.formState.errors.root.message}
          </Alert>
        )}
      </Stack>
    </SettingsSection>
  );
}
