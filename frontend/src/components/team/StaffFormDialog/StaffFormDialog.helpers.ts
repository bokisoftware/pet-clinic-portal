import type { StaffFormValues } from './StaffFormDialog.types';
import type { CreateStaffMemberBody, UpdateStaffMemberBody } from '../../../api/generated';

export function toCreateStaffInput(values: StaffFormValues): CreateStaffMemberBody {
  return {
    email: values.email.trim(),
    password: values.password,
    displayName: values.displayName.trim(),
    specialties: splitSpecialties(values.specialties),
    isManager: values.isManager,
  };
}

export function toUpdateStaffInput(values: StaffFormValues): UpdateStaffMemberBody {
  return { displayName: values.displayName.trim(), specialties: splitSpecialties(values.specialties) };
}

export function splitSpecialties(value: string): string[] {
  return value
    .split(',')
    .map((specialty) => specialty.trim())
    .filter(Boolean);
}
