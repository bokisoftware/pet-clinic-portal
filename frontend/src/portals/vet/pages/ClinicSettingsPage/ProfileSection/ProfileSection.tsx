import './ProfileSection.css';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import type { StaffDetail, UpdateStaffMemberBody } from '../../../../../api/generated/portal';
import { SettingsSection } from '../../../../../components/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zUpdateStaffMemberBody } from '../../../../../api/generated/portal/zod.gen';

type Values = { displayName: string; specialties: string[] };

const COMMON_SPECIALTIES = [
  'general',
  'surgery',
  'dentistry',
  'dermatology',
  'exotics',
  'cardiology',
  'internal medicine',
  'ophthalmology',
];

type Props = { me: StaffDetail; onSave: (patch: UpdateStaffMemberBody) => Promise<void> };

export function ProfileSection({ me, onSave }: Props) {
  const form = useForm<Values>({
    defaultValues: { displayName: me.displayName, specialties: me.specialties },
    resolver: bodyResolver(zUpdateStaffMemberBody, (values) => ({
      displayName: values.displayName.trim(),
      specialties: values.specialties,
    })),
  });

  useEffect(() => {
    if (!form.formState.isDirty) form.reset({ displayName: me.displayName, specialties: me.specialties });
  }, [me, form]);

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
          <Autocomplete
            multiple
            freeSolo
            options={COMMON_SPECIALTIES}
            value={field.value}
            onChange={(_, value) => field.onChange(value.map((v) => v.trim().toLowerCase()).filter(Boolean))}
            renderValue={(values, getItemProps) =>
              values.map((value, index) => (
                <Chip {...getItemProps({ index })} key={value} label={value} size="small" />
              ))
            }
            renderInput={(params) => <TextField {...params} label="Specialties" />}
          />
        )}
      />
      <TextField label="Email" value={me.email} disabled />
      {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
    </SettingsSection>
  );
}
