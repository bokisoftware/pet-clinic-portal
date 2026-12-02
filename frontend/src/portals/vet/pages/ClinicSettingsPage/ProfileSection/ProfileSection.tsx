import { SpecialtiesField } from '../../../../../components/team/SpecialtiesField';
import { EmailField } from '../../../../../components/account/EmailField';
import './ProfileSection.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zUpdateStaffMemberBody } from '../../../../../api/generated/zod.gen';
import type { StaffDetail, UpdateStaffMemberBody } from '../../../../../api/generated';

export type Values = { displayName: string; specialties: string[] };

export type Props = { me: StaffDetail; onSave: (patch: UpdateStaffMemberBody) => Promise<void> };

export function ProfileSection({ me, onSave }: Props) {
  const form = useForm<Values>({
    values: { displayName: me.displayName, specialties: me.specialties },
    resetOptions: { keepDirtyValues: true },
    resolver: bodyResolver(zUpdateStaffMemberBody, (values) => ({
      displayName: values.displayName.trim(),
      specialties: values.specialties,
    })),
  });

  useSaveBarForm('profile', form, async (values) =>
    onSave({ displayName: values.displayName.trim(), specialties: values.specialties }),
  );

  return (
    <SettingsSection id="profile" title="Your profile" className="profile-section">
      <Controller
        name="displayName"
        control={form.control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Name shown to owners"
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
            slotProps={{ htmlInput: { 'data-testid': 'profile-name-input' } }}
          />
        )}
      />
      <Controller
        name="specialties"
        control={form.control}
        render={({ field }) => (
          <SpecialtiesField value={field.value} onChange={field.onChange} testId="profile-specialties" />
        )}
      />
      <EmailField email={me.email} testId="profile-email" />
      {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
    </SettingsSection>
  );
}
