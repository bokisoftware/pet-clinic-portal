import type { StaffFormValues } from './StaffFormDialog.types';
import type { CreateStaffMemberBody, UpdateStaffMemberBody } from '../../../api/generated';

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
