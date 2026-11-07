import { ForbiddenError, ValidationError } from '../http/errors.js';
import { type JwtUser } from './auth.js';

export type Actor = Pick<JwtUser, 'sub' | 'role' | 'clinicId' | 'demo'>;

export function clinicFor(actor: Actor, clinicIdForAdmin: string | undefined): string {
  if (actor.role === 'admin') {
    if (!clinicIdForAdmin)
      throw new ValidationError('clinicId is required for admins', [
        { path: 'clinicId', message: 'Required' },
      ]);
    return clinicIdForAdmin;
  }
  if (!actor.clinicId) throw new ForbiddenError('No clinic in token');
  return actor.clinicId;
}

export async function requireOwner<TOwner>(
  owners: { findByUserId(clinicId: string, userId: string): Promise<TOwner | undefined> },
  actor: Actor,
): Promise<TOwner> {
  if (actor.role !== 'owner' || !actor.clinicId) throw new ForbiddenError('Owner account required');
  const owner = await owners.findByUserId(actor.clinicId, actor.sub);
  if (!owner) throw new ForbiddenError('Owner profile not found');
  return owner;
}
