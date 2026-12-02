import { SpecialtiesField } from '../SpecialtiesField';
import './StaffFormDialog.css';
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import { FormSheet } from '../../ui/FormSheet';
import { bodyResolver } from '../../../lib/bodyResolver';
import { zCreateStaffMemberBody, zUpdateStaffMemberBody } from '../../../api/generated/zod.gen';
import { useMutation } from '@tanstack/react-query';
import {
  createStaffMemberMutation,
  updateStaffMemberMutation,
} from '../../../api/generated/@tanstack/react-query.gen';
import { applyServerErrors } from '../../../lib/saveBarForm';
import type { StaffMember } from '../../../api/generated';
import type { CreateStaffMemberBody, UpdateStaffMemberBody } from '../../../api/generated';

export function toCreateStaffInput(values: StaffFormValues): CreateStaffMemberBody {
  return {
    email: values.email.trim(),
    displayName: values.displayName.trim(),
    specialties: values.specialties,
    isManager: values.isManager,
  };
}

export function toUpdateStaffInput(values: StaffFormValues): UpdateStaffMemberBody {
  return { displayName: values.displayName.trim(), specialties: values.specialties };
}

export type StaffFormValues = {
  email: string;
  displayName: string;
  specialties: string[];
  isManager: boolean;
};

export type Props = {
  open: boolean;
  clinicId: string;
  staff?: StaffMember | undefined;
  onClose: () => void;
};

export function StaffFormDialog({ open, clinicId, staff, onClose }: Props) {
  const create = useMutation(createStaffMemberMutation());
  const update = useMutation(updateStaffMemberMutation());
  const form = useForm<StaffFormValues>({
    defaultValues: {
      email: '',
      displayName: staff?.displayName ?? '',
      specialties: staff?.specialties ?? [],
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
          <Typography variant="body2" className="invite-note" data-testid="staff-invite-note">
            They get an email with a link to set their own password.
          </Typography>
        </>
      )}
      <Controller
        name="specialties"
        control={form.control}
        render={({ field }) => (
          <SpecialtiesField value={field.value} onChange={field.onChange} testId="staff-specialties-input" />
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
