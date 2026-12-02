import type { Role } from '../../common/auth/auth.js';
import type { User } from '../../db/schema/users.js';
import type { MeView } from './auth.types.js';

export type MeContext = { role: Role; clinicSlug: string | null; phone: string | null; demo: boolean };

export function rolesOf(user: Pick<User, 'role' | 'isAdmin'>): Role[] {
  return user.role === 'vet' && user.isAdmin ? ['vet', 'admin'] : [user.role];
}

export function canActAsDemoAdmin(user: User): boolean {
  return user.role === 'vet' && user.isManager && user.clinicId !== null;
}

export function activeRoleOf(user: User, requested: Role | undefined, demo?: string): Role {
  if (requested === 'admin' && demo !== undefined) return canActAsDemoAdmin(user) ? 'admin' : user.role;
  return requested && rolesOf(user).includes(requested) ? requested : user.role;
}

export function toMeView(user: User, { role, clinicSlug, phone, demo }: MeContext): MeView {
  return {
    id: user.id,
    email: user.email,
    role,
    roles: demo ? [role] : rolesOf(user),
    displayName: user.displayName,
    clinicId: user.clinicId,
    clinicSlug,
    isManager: user.isManager,
    phone,
    preferences: {
      timeZone: user.preferences.timeZone ?? null,
      dateOrder: user.preferences.dateOrder ?? null,
      hourCycle: user.preferences.hourCycle ?? null,
    },
    demo,
    emailVerified: demo || user.emailVerifiedAt !== null,
  };
}
