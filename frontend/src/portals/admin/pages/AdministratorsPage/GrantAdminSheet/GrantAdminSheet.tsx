import './GrantAdminSheet.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import { useMutation } from '@tanstack/react-query';
import { addAdministratorMutation } from '../../../../../api/generated/@tanstack/react-query.gen';
import { zAddAdministratorBody } from '../../../../../api/generated/zod.gen';
import { FormSheet } from '../../../../../components/ui/FormSheet';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { applyServerErrors } from '../../../../../lib/saveBarForm';
import type { GrantValues } from '../AdministratorsPage';

export type Props = { open: boolean; onClose: () => void };

export function GrantAdminSheet({ open, onClose }: Props) {
  const grant = useMutation(addAdministratorMutation());
  const form = useForm<GrantValues>({
    defaultValues: { email: '' },
    resolver: bodyResolver(zAddAdministratorBody, (values) => ({ email: values.email.trim() })),
  });
  const rootError = form.formState.errors.root?.message;

  function submit(values: GrantValues) {
    grant.mutate(
      { body: { email: values.email.trim() } },
      { onSuccess: onClose, onError: (error) => applyServerErrors(form, error) },
    );
  }

  return (
    <FormSheet
      className="grant-admin-sheet"
      open={open}
      onClose={onClose}
      maxWidth="xs"
      title="Add administrator"
      onSubmit={form.handleSubmit(submit)}
      submitLabel="Add"
      submitting={grant.isPending}
      submitTestId="save-admin-button"
      testId="grant-admin-sheet"
    >
      <Controller
        name="email"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Vet's email"
            type="email"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'admin-email-input' } }}
          />
        )}
      />
      {rootError && (
        <Alert severity="error" data-testid="grant-admin-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
