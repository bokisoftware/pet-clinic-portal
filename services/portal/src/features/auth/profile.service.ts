import { DEMO_BLOCKED } from '../../common/auth/actor.js';
import type { Role } from '../../common/auth/auth.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { hashPassword, verifyPassword } from '../../common/auth/password.js';
import { assertStrongPassword } from '../../common/auth/password-policy.js';
import { canonicalTimeZone } from '../../common/timezone.js';
import { normalizeEmail } from '../../common/http/validation.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { User, UserPreferences } from '../../db/schema/users.js';
import type { AuthResult, MeView, PasswordChange, PreferencesPatch, ProfilePatch } from './auth.types.js';
import type { SessionsService } from './sessions.service.js';
import type { UsersRepo } from './users.repository.js';

export type ProfileDeps = { users: UsersRepo; owners: OwnersRepo; sessions: SessionsService };

export type EmailChange = { email: string; currentPassword: string };

export class ProfileService {
  constructor(private readonly deps: ProfileDeps) {}

  async updateProfile(
    userId: string,
    patch: ProfilePatch,
    activeRole?: Role,
    demo?: string,
  ): Promise<MeView> {
    const user = await this.deps.sessions.activeUser(userId);
    const ownerClinicId = user.role === 'owner' ? user.clinicId : null;
    if (patch.phone !== undefined && ownerClinicId === null)
      throw new ValidationError('Invalid profile', [
        { path: 'phone', message: 'Only pet owners have a phone' },
      ]);
    const changes: { displayName?: string; preferences?: UserPreferences } = {};
    if (patch.displayName !== undefined) changes.displayName = patch.displayName.trim();
    if (patch.preferences !== undefined)
      changes.preferences = mergePreferences(user.preferences, patch.preferences);
    const updated =
      Object.keys(changes).length === 0 ? user : await this.deps.users.updateById(user.id, changes);
    if (!updated) throw new NotFoundError('Account not found');
    if (patch.phone !== undefined && ownerClinicId !== null)
      await this.deps.owners.updatePhone(ownerClinicId, user.id, patch.phone.trim());
    return this.deps.sessions.me(updated.id, activeRole, demo);
  }

  async changeEmail(userId: string, change: EmailChange, activeRole?: Role, demo?: string): Promise<MeView> {
    const user = await this.confirmed(userId, change.currentPassword, demo);
    const email = normalizeEmail(change.email);
    const taken =
      (await this.deps.users.findAdminByEmail(email)) ??
      (await this.deps.users.findVetByEmail(email)) ??
      (user.clinicId ? await this.deps.users.findStaffOrOwnerByEmail(user.clinicId, email) : undefined);
    if (taken && taken.id !== user.id)
      throw new ConflictError('An account with this email already exists', [
        { path: 'email', message: 'Already in use' },
      ]);
    const updated = await this.deps.users.updateById(user.id, { email });
    if (!updated) throw new NotFoundError('Account not found');
    return this.deps.sessions.me(updated.id, activeRole, demo);
  }

  async changePassword(
    userId: string,
    change: PasswordChange,
    activeRole?: Role,
    demo?: string,
  ): Promise<AuthResult> {
    const user = await this.confirmed(userId, change.currentPassword, demo);
    if (change.currentPassword === change.newPassword)
      throw new ValidationError('Invalid password', [
        { path: 'newPassword', message: 'Must differ from the current password' },
      ]);
    assertStrongPassword(change.newPassword, 'newPassword', [user.email, user.displayName]);
    const updated = await this.deps.users.updateById(user.id, {
      passwordHash: await hashPassword(change.newPassword),
      tokenVersion: user.tokenVersion + 1,
    });
    if (!updated) throw new NotFoundError('Account not found');
    return this.deps.sessions.issueFor(updated, { role: activeRole });
  }

  private async confirmed(userId: string, currentPassword: string, demo: string | undefined): Promise<User> {
    if (demo !== undefined) throw new ForbiddenError(DEMO_BLOCKED);
    const user = await this.deps.sessions.activeUser(userId);
    if (!(await verifyPassword(currentPassword, user.passwordHash)))
      throw new ValidationError('Invalid password', [{ path: 'currentPassword', message: 'Incorrect' }]);
    return user;
  }
}

function mergePreferences(current: UserPreferences, patch: PreferencesPatch): UserPreferences {
  const next: UserPreferences = { ...current };
  if (patch.timeZone !== undefined) {
    if (patch.timeZone === null) delete next.timeZone;
    else {
      const zone = canonicalTimeZone(patch.timeZone);
      if (zone === null)
        throw new ValidationError('Invalid profile', [
          { path: 'preferences.timeZone', message: 'Not an IANA time zone' },
        ]);
      next.timeZone = zone;
    }
  }
  if (patch.dateOrder !== undefined) {
    if (patch.dateOrder === null) delete next.dateOrder;
    else next.dateOrder = patch.dateOrder;
  }
  if (patch.hourCycle !== undefined) {
    if (patch.hourCycle === null) delete next.hourCycle;
    else next.hourCycle = patch.hourCycle;
  }
  return next;
}
