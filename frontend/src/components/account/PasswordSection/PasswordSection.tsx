import './PasswordSection.css';
import { Controller, useForm, useWatch } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { SettingsSection } from '../../ui/SettingsSection';
import { applyServerErrors } from '../../../lib/saveBarForm';
import { useMutation } from '@tanstack/react-query';
import { changePasswordMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { setSession } from '../../../auth/store';
import { bodyResolver } from '../../../lib/bodyResolver';
import type { Values } from './PasswordSection.types';
import { EMPTY, PASSWORD_FORM } from './PasswordSection.constants';

export function PasswordSection() {
  const change = useMutation({
    ...changePasswordMutation(),
    onSuccess: (session) => setSession(session.accessToken, session.user),
  });
  const form = useForm<Values>({ defaultValues: EMPTY, resolver: bodyResolver(PASSWORD_FORM) });
  const [currentPassword, newPassword, repeat] = useWatch({
    control: form.control,
    name: ['currentPassword', 'newPassword', 'repeat'],
  });
  const filled = Boolean(currentPassword && newPassword && repeat);
  function submit(values: Values) {
    change.mutate(
      { body: { currentPassword: values.currentPassword, newPassword: values.newPassword } },
      { onSuccess: () => form.reset(EMPTY), onError: (error) => applyServerErrors(form, error) },
    );
  }

  return (
    <SettingsSection id="password" title="Password">
      <Stack component="form" className="password-section" onSubmit={form.handleSubmit(submit)} noValidate>
        <Controller
          name="currentPassword"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              type="password"
              label="Current password"
              slotProps={{ htmlInput: { 'data-testid': 'current-password-input' } }}
              autoComplete="current-password"
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
            />
          )}
        />
        <Controller
          name="newPassword"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              type="password"
              label="New password"
              slotProps={{ htmlInput: { 'data-testid': 'new-password-input' } }}
              autoComplete="new-password"
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
            />
          )}
        />
        <Controller
          name="repeat"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              type="password"
              label="Repeat new password"
              slotProps={{ htmlInput: { 'data-testid': 'confirm-password-input' } }}
              autoComplete="new-password"
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
            />
          )}
        />
        {form.formState.errors.root && (
          <Alert severity="error" data-testid="password-result">
            {form.formState.errors.root.message}
          </Alert>
        )}
        {change.isSuccess && (
          <Alert severity="success" data-testid="password-result">
            Password changed
          </Alert>
        )}
        <Button
          type="submit"
          variant="outlined"
          className="submit"
          disabled={!filled || change.isPending}
          data-testid="change-password-button"
        >
          {change.isPending ? 'Changing' : 'Change password'}
        </Button>
      </Stack>
    </SettingsSection>
  );
}
