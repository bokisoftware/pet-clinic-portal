import './PasswordSection.css';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { applyServerErrors } from '../../../../../lib/saveBarForm';
import { useMutation } from '@tanstack/react-query';
import { changePasswordMutation } from '../../../../../api/generated/portal/@tanstack/react-query.gen';
import { setSession } from '../../../../../auth/store';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zChangePasswordBody } from '../../../../../api/generated/portal/zod.gen';
import * as z from 'zod';

type Values = { currentPassword: string; newPassword: string; repeat: string };
const EMPTY: Values = { currentPassword: '', newPassword: '', repeat: '' };

const PASSWORD_FORM = zChangePasswordBody
  .extend({ repeat: z.string() })
  .refine((values) => values.repeat === values.newPassword, { path: ['repeat'], message: 'Does not match' });

export function PasswordSection() {
  const change = useMutation({
    ...changePasswordMutation(),
    onSuccess: (session) => setSession(session.accessToken, session.user),
  });
  const form = useForm<Values>({ defaultValues: EMPTY, resolver: bodyResolver(PASSWORD_FORM) });
  const [done, setDone] = useState(false);

  async function submit(values: Values) {
    setDone(false);
    try {
      await change.mutateAsync({
        body: { currentPassword: values.currentPassword, newPassword: values.newPassword },
      });
      form.reset(EMPTY);
      setDone(true);
    } catch (error) {
      applyServerErrors(form, error);
    }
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
              autoComplete="new-password"
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
            />
          )}
        />
        {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
        {done && <Alert severity="success">Password changed</Alert>}
        <Button type="submit" variant="outlined" className="submit" disabled={change.isPending}>
          Change password
        </Button>
      </Stack>
    </SettingsSection>
  );
}
