import type { DemoRole } from '../../../../api/generated';
import type { RoleOption } from './DemoBanner.types';

export const SESSION_REFRESH_MS = 60 * 1000;

export const ROLE_OPTIONS: RoleOption[] = [
  { role: 'vet', label: 'Vet', portal: 'Clinic portal' },
  { role: 'owner', label: 'Pet owner', portal: 'Pet owner portal' },
  { role: 'admin', label: 'Admin', portal: 'Admin console' },
];

export function roleLabel(role: DemoRole): string {
  return ROLE_OPTIONS.find((option) => option.role === role)?.label ?? role;
}
