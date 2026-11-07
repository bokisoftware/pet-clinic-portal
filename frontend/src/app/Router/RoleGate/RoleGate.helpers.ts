import type { Me, Role, StaffRole } from '../../../api/generated';

export function isOtherClinic(user: Me | null, role: Role, clinicSlug: string | undefined): boolean {
  return user !== null && role === 'owner' && clinicSlug !== undefined && user.clinicSlug !== clinicSlug;
}

export function roleToSwitchTo(user: Me | null, role: Role): StaffRole | null {
  if (user === null || role === 'owner' || user.role === role) return null;
  return user.roles.includes(role) ? role : null;
}
