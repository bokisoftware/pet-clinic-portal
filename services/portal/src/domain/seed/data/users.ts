import type { NewUser } from '../../schema/users.js';
import { must, type Manifest } from '../manifest.js';

const SPECIALTIES: Record<string, string[]> = {
  annJames: ['general', 'surgery'],
  benCarter: ['dentistry'],
  williamClark: ['general'],
  lauraMiller: ['exotics'],
};

export function userRows(
  m: Manifest,
  passwordHash: string,
  managerIds: ReadonlySet<string> = new Set(),
): NewUser[] {
  return Object.entries(m.users).map(([key, u]) => {
    const clinicId = u.clinic === null ? null : must(m.clinics, u.clinic, 'clinics').id;
    return {
      id: u.id,
      clinicId,
      email: u.email,
      passwordHash,
      role: u.role,
      displayName: u.displayName,
      specialties: u.role === 'vet' ? (SPECIALTIES[key] ?? []) : null,
      isManager: managerIds.has(u.id),
      isAdmin: u.isAdmin ?? false,
      isActive: true,
    };
  });
}
