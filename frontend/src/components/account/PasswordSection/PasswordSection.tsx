import { PasswordField } from '../../../components/ui/PasswordField';
import { strongPassword } from '../../../lib/passwordStrength';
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
import { zChangePasswordBody } from '../../../api/generated/zod.gen';
import * as z from 'zod';

const EMPTY: Values = { currentPassword: '', newPassword: '', repeat: '' };

const PASSWORD_FORM = zChangePasswordBody
  .extend({ repeat: z.string() })
  .refine((values) => values.repeat === values.newPassword, { path: ['repeat'], message: 'Does not match' });

export type Values = { currentPassword: string; newPassword: string; repeat: string };

export function PasswordSection() {
  const change = useMutation({
    ...changePasswordMutation(),
    onSuccess: (session) => setSession(session.accessToken, session.user),
  });
  const form = useForm<Values>({
    defaultValues: EMPTY,
    resolver: strongPassword(bodyResolver(PASSWORD_FORM), 'newPassword'),
  });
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
        <PasswordField
          control={form.control}
          name="newPassword"
          label="New password"
          testId="new-password-input"
          autoComplete="new-password"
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
