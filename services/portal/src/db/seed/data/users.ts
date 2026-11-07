import type { NewUser } from '../../schema/users.js';
import { must, type Manifest } from '../manifest.js';

const SPECIALTIES: Record<string, string[]> = {
  annJames: ['general', 'surgery'],
  benCarter: ['dentistry'],
  williamClark: ['general'],
  lauraMiller: ['exotics'],
};

export function userRows(
  manifest: Manifest,
  passwordHash: string,
  managerIds: ReadonlySet<string> = new Set(),
): NewUser[] {
  return Object.entries(manifest.users).map(([key, user]) => {
    const clinicId = user.clinic === null ? null : must(manifest.clinics, user.clinic, 'clinics').id;
    return {
      id: user.id,
      clinicId,
      email: user.email,
      passwordHash,
      role: user.role,
      displayName: user.displayName,
      specialties: user.role === 'vet' ? (SPECIALTIES[key] ?? []) : null,
      isManager: managerIds.has(user.id),
      isAdmin: user.isAdmin ?? false,
      isActive: true,
    };
  });
}
