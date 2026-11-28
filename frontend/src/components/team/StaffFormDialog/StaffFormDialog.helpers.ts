import type { StaffFormValues } from './StaffFormDialog.types';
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
