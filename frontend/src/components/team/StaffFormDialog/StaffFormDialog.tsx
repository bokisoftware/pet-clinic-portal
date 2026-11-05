import './StaffFormDialog.css';
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import { FormSheet } from '../../ui/FormSheet';
import { bodyResolver } from '../../../lib/bodyResolver';
import { zCreateStaffMemberBody, zUpdateStaffMemberBody } from '../../../api/generated/zod.gen';
import type { StaffFormValues, Props } from './StaffFormDialog.types';
import { toCreateStaffInput, toUpdateStaffInput } from './StaffFormDialog.helpers';
import { useMutation } from '@tanstack/react-query';
import {
  createStaffMemberMutation,
  updateStaffMemberMutation,
} from '../../../api/generated/@tanstack/react-query.gen';
import { applyServerErrors } from '../../../lib/saveBarForm';

export function StaffFormDialog({ open, clinicId, staff, onClose }: Props) {
  const create = useMutation(createStaffMemberMutation());
  const update = useMutation(updateStaffMemberMutation());
  const form = useForm<StaffFormValues>({
    defaultValues: {
      email: '',
      password: '',
      displayName: staff?.displayName ?? '',
      specialties: staff?.specialties.join(', ') ?? '',
      isManager: false,
    },
    resolver: staff
      ? bodyResolver(zUpdateStaffMemberBody, toUpdateStaffInput)
      : bodyResolver(zCreateStaffMemberBody, toCreateStaffInput),
  });
  const rootError = form.formState.errors.root?.message;

  function submit(values: StaffFormValues) {
    const callbacks = { onSuccess: onClose, onError: (error: unknown) => applyServerErrors(form, error) };
    if (staff)
      update.mutate(
        { path: { id: clinicId, userId: staff.id }, body: toUpdateStaffInput(values) },
        callbacks,
      );
    else create.mutate({ path: { id: clinicId }, body: toCreateStaffInput(values) }, callbacks);
  }

  return (
    <FormSheet
      className="staff-form-dialog"
      open={open}
      onClose={onClose}
      maxWidth="xs"
      title={staff ? `Edit ${staff.displayName}` : 'New staff member'}
      onSubmit={form.handleSubmit(submit)}
      submitLabel={staff ? 'Save' : 'Create'}
      submitting={create.isPending || update.isPending}
      submitTestId="save-staff-button"
      testId="staff-form-dialog"
    >
      <Controller
        name="displayName"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Name"
            fullWidth
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'staff-name-input' } }}
          />
        )}
      />
      {!staff && (
        <>
          <Controller
            name="email"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                type="email"
                label="Email"
                fullWidth
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': 'staff-email-input' } }}
              />
            )}
          />
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                type="password"
                label="Password"
                fullWidth
                error={fieldState.invalid}
                helperText={fieldState.error?.message}
                slotProps={{ htmlInput: { 'data-testid': 'staff-password-input' } }}
              />
            )}
          />
        </>
      )}
      <Controller
        name="specialties"
        control={form.control}
        render={({ field }) => (
          <TextField
            {...field}
            label="Specialties"
            fullWidth
            slotProps={{ htmlInput: { 'data-testid': 'staff-specialties-input' } }}
          />
        )}
      />
      {!staff && (
        <Controller
          name="isManager"
          control={form.control}
          render={({ field }) => (
            <FormControlLabel
              label="Clinic manager"
              control={
                <Switch
                  checked={field.value}
                  onChange={(event) => field.onChange(event.target.checked)}
                  data-testid="staff-manager-switch"
                />
              }
            />
          )}
        />
      )}
      {rootError && (
        <Alert severity="error" data-testid="staff-form-error">
          {rootError}
        </Alert>
      )}
    </FormSheet>
  );
}
