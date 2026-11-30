import { ForbiddenError, NotFoundError, ValidationError } from '../http/errors.js';
import { type JwtUser } from './auth.js';

export type Actor = Pick<JwtUser, 'sub' | 'role' | 'clinicId' | 'demo'>;

export const DEMO_BLOCKED = 'Not available in the demo.';
export const DEMO_UPLOADS_OFF = "For security reasons we don't allow image uploads in demo mode.";

export function isDemoAdmin(actor: Actor): boolean {
  return actor.role === 'admin' && actor.demo !== undefined;
}

export function adminScope(actor: Actor, requested: string | undefined): string | undefined {
  if (!isDemoAdmin(actor)) return requested;
  if (!actor.clinicId || (requested !== undefined && requested !== actor.clinicId))
    throw new NotFoundError('Clinic not found');
  return actor.clinicId;
}

export function assertClinicScope(actor: Actor, clinicId: string): void {
  adminScope(actor, clinicId);
}

export function forbidInDemo(actor: Actor): void {
  if (actor.demo !== undefined) throw new ForbiddenError(DEMO_BLOCKED);
}

export function clinicFor(actor: Actor, clinicIdForAdmin: string | undefined): string {
  if (actor.role === 'admin') {
    const clinicId = adminScope(actor, clinicIdForAdmin);
    if (!clinicId)
      throw new ValidationError('clinicId is required for admins', [
        { path: 'clinicId', message: 'Required' },
      ]);
    return clinicId;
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
