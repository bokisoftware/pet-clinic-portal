import './EmailField.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { changeEmailMutation } from '../../../api/generated/@tanstack/react-query.gen';
import { zChangeEmailBody } from '../../../api/generated/zod.gen';
import { updateSessionUser } from '../../../auth/store';
import { useAuth } from '../../../auth/useAuth';
import { bodyResolver } from '../../../lib/bodyResolver';
import { applyServerErrors } from '../../../lib/saveBarForm';
import { FormSheet } from '../../ui/FormSheet';

export type Props = { email: string; testId?: string };

export type Values = { email: string; currentPassword: string };

export function EmailField({ email, testId = 'account-email' }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const change = useMutation({ ...changeEmailMutation(), onSuccess: updateSessionUser });
  const form = useForm<Values>({
    defaultValues: { email: '', currentPassword: '' },
    resolver: bodyResolver(zChangeEmailBody, (values) => ({ ...values, email: values.email.trim() })),
  });
  const rootError = form.formState.errors.root?.message;

  function close() {
    setOpen(false);
    form.reset();
    change.reset();
  }

  return (
    <Stack direction="row" className="email-field">
      <TextField
        label="Email"
        className="value"
        value={email}
        disabled
        slotProps={{ htmlInput: { 'data-testid': testId } }}
      />
      {!user?.demo && (
        <Button variant="outlined" onClick={() => setOpen(true)} data-testid="change-email-button">
          Change
        </Button>
      )}
      <FormSheet
        className="email-change-sheet"
        open={open}
        onClose={close}
        maxWidth="xs"
        title="Change email"
        submitLabel="Save"
        submitting={change.isPending}
        submitTestId="save-email-button"
        testId="email-change-sheet"
        onSubmit={form.handleSubmit((values) =>
          change.mutate(
            { body: { email: values.email.trim(), currentPassword: values.currentPassword } },
            { onSuccess: close, onError: (error) => applyServerErrors(form, error) },
          ),
        )}
      >
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <TextField
              {...field}
              type="email"
              label="New email"
              autoComplete="email"
              error={fieldState.invalid}
              helperText={fieldState.error?.message}
              slotProps={{ htmlInput: { 'data-testid': 'new-email-input' } }}
            />
          )}
        />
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
              slotProps={{ htmlInput: { 'data-testid': 'email-password-input' } }}
            />
          )}
        />
        {rootError && <Alert severity="error">{rootError}</Alert>}
      </FormSheet>
    </Stack>
  );
}
