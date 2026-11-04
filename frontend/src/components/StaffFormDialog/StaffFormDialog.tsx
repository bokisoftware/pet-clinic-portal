import './StaffFormDialog.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import { errorMessage, fieldErrorsOf, SAVE_FAILED } from '../../api/client';
import type { CreateStaffMemberBody, StaffMember, UpdateStaffMemberBody } from '../../api/generated/portal';
import { FormSheet } from '../FormSheet';
import { bodyResolver } from '../../lib/bodyResolver';
import { zCreateStaffMemberBody, zUpdateStaffMemberBody } from '../../api/generated/portal/zod.gen';

export type StaffFormValues = {
  email: string;
  password: string;
  displayName: string;
  specialties: string;
  isManager: boolean;
};

export function toCreateStaffInput(v: StaffFormValues): CreateStaffMemberBody {
  return {
    email: v.email.trim(),
    password: v.password,
    displayName: v.displayName.trim(),
    specialties: splitSpecialties(v.specialties),
    isManager: v.isManager,
  };
}

export function toUpdateStaffInput(v: StaffFormValues): UpdateStaffMemberBody {
  return { displayName: v.displayName.trim(), specialties: splitSpecialties(v.specialties) };
}

export function splitSpecialties(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

type Props = {
  open: boolean;
  staff?: StaffMember | undefined;
  onCreate: (body: CreateStaffMemberBody) => Promise<void>;
  onUpdate: (body: UpdateStaffMemberBody) => Promise<void>;
  onClose: () => void;
};

export function StaffFormDialog({ open, staff, onCreate, onUpdate, onClose }: Props) {
  const form = useForm<StaffFormValues>({
    defaultValues: { email: '', password: '', displayName: '', specialties: '', isManager: false },
    resolver: staff
      ? bodyResolver(zUpdateStaffMemberBody, toUpdateStaffInput)
      : bodyResolver(zCreateStaffMemberBody, toCreateStaffInput),
  });
  const rootError = form.formState.errors.root?.message;

  useEffect(() => {
    if (open)
      form.reset({
        email: '',
        password: '',
        displayName: staff?.displayName ?? '',
        specialties: staff?.specialties.join(', ') ?? '',
        isManager: false,
      });
  }, [open, staff, form]);

  async function submit(values: StaffFormValues) {
    try {
      if (staff) await onUpdate(toUpdateStaffInput(values));
      else await onCreate(toCreateStaffInput(values));
      onClose();
    } catch (err) {
      const details = fieldErrorsOf(err);
      for (const d of details) {
        if (d.path === 'email' || d.path === 'password' || d.path === 'displayName')
          form.setError(d.path, { message: d.message });
      }
      if (details.length === 0)
        form.setError('root', {
          message: errorMessage(err, SAVE_FAILED),
        });
    }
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
      submitting={form.formState.isSubmitting}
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
