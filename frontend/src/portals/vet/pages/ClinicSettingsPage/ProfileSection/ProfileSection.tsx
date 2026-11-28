import { EmailField } from '../../../../../components/account/EmailField';
import './ProfileSection.css';
import { Controller, useForm } from 'react-hook-form';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { useSaveBarForm } from '../../../../../lib/saveBarForm';
import { bodyResolver } from '../../../../../lib/bodyResolver';
import { zUpdateStaffMemberBody } from '../../../../../api/generated/zod.gen';
import type { Values, Props } from './ProfileSection.types';
import { COMMON_SPECIALTIES } from './ProfileSection.constants';

import { saveBarPopperProps } from '../../../../../lib/saveBarPopper';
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
          <Autocomplete
            multiple
            freeSolo
            options={COMMON_SPECIALTIES}
            slotProps={{ popper: saveBarPopperProps }}
            value={field.value}
            onChange={(_, value) =>
              field.onChange(value.map((specialty) => specialty.trim().toLowerCase()).filter(Boolean))
            }
            renderValue={(values, getItemProps) =>
              values.map((value, index) => (
                <Chip {...getItemProps({ index })} key={value} label={value} size="small" />
              ))
            }
            renderInput={(params) => <TextField {...params} label="Specialties" />}
          />
        )}
      />
      <EmailField email={me.email} testId="profile-email" />
      {form.formState.errors.root && <Alert severity="error">{form.formState.errors.root.message}</Alert>}
    </SettingsSection>
  );
}
