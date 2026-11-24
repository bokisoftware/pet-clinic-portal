import { forbidInDemo, isDemoAdmin, type Actor } from '../../common/auth/actor.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { normalizeEmail } from '../../common/http/validation.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { User } from '../../db/schema/users.js';

export type AdministratorView = User;

export class AdministratorsService {
  constructor(private readonly users: UsersRepo) {}

  async list(actor: Actor): Promise<AdministratorView[]> {
    requireAdmin(actor);
    if (isDemoAdmin(actor)) {
      const self = await this.users.findById(actor.sub);
      return self ? [self] : [];
    }
    return this.users.listAdministrators();
  }

  async grant(actor: Actor, email: string): Promise<AdministratorView> {
    requireAdmin(actor);
    forbidInDemo(actor);
    const vet = await this.users.findVetByEmail(normalizeEmail(email));
    if (!vet || !vet.isActive)
      throw new ValidationError('No active vet with this email', [
        { path: 'email', message: 'Not an active vet' },
      ]);
    if (vet.isAdmin) throw new ConflictError('This vet is already an administrator');
    const updated = await this.users.setAdminKeepingOne(vet.id, true);
    if (!updated || updated === 'last-admin') throw new NotFoundError('Vet not found');
    return updated;
  }

  async revoke(actor: Actor, userId: string): Promise<void> {
    requireAdmin(actor);
    forbidInDemo(actor);
    const result = await this.users.setAdminKeepingOne(userId, false);
    if (result === 'last-admin') throw new ConflictError('The platform needs at least one administrator');
    if (!result) throw new NotFoundError('No vet with admin access found');
  }
}

function requireAdmin(actor: Actor): void {
  if (actor.role !== 'admin') throw new ForbiddenError('Administrators only');
}
