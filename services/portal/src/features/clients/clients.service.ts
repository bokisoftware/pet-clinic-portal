import { type Actor, clinicFor, forbidInDemo } from '../../common/auth/actor.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../common/http/errors.js';
import { hashInviteToken, newInviteToken } from '../../common/auth/invite-token.js';
import { DAY_MS, type Clock } from '../../common/time.js';
import { normalizeEmail } from '../../common/http/validation.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { ClientRow, OwnersRepo } from './owners.repository.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { CreateClientBody } from './clients.schema.js';
import type { Static } from '@sinclair/typebox';

export type CreateClientInput = Static<typeof CreateClientBody>;
export type ClientInvite = { path: string; expiresAt: Date };
export type ClientView = ClientRow;

export const INVITE_TTL_MS = 7 * DAY_MS;

export class ClientsService {
  constructor(
    private readonly owners: OwnersRepo,
    private readonly users: UsersRepo,
    private readonly clinics: ClinicsRepo,
    private readonly clock: Clock,
  ) {}

  async list(actor: Actor, clinicIdForAdmin: string | undefined): Promise<ClientView[]> {
    return this.owners.listClients(clinicFor(actor, clinicIdForAdmin));
  }

  async create(actor: Actor, input: CreateClientInput): Promise<ClientView> {
    const clinicId = vetClinic(actor);
    const email = normalizeEmail(input.email);
    if (await this.users.findStaffOrOwnerByEmail(clinicId, email))
      throw new ConflictError('Someone at this clinic already uses this email', [
        { path: 'email', message: 'Already registered at this clinic' },
      ]);
    const { owner } = await this.owners.createWithUser(
      {
        clinicId,
        email,
        passwordHash: null,
        role: 'owner',
        displayName: input.displayName.trim(),
        specialties: null,
        isActive: true,
      },
      { phone: input.phone.trim() },
    );
    return this.require(clinicId, owner.id);
  }

  async invite(actor: Actor, ownerId: string): Promise<ClientInvite> {
    forbidInDemo(actor);
    const clinicId = vetClinic(actor);
    const client = await this.require(clinicId, ownerId);
    if (client.portalActive) throw new ConflictError('This owner already uses the portal');
    const clinic = await this.clinics.findById(clinicId);
    if (!clinic) throw new NotFoundError('Clinic not found');
    const token = newInviteToken();
    const expiresAt = new Date(this.clock.now().getTime() + INVITE_TTL_MS);
    await this.users.updateById(client.owner.userId, {
      inviteTokenHash: hashInviteToken(token),
      inviteExpiresAt: expiresAt,
    });
    return { path: `/portal/${clinic.slug}/activate?token=${token}`, expiresAt };
  }

  private async require(clinicId: string, ownerId: string): Promise<ClientView> {
    const client = await this.owners.findClient(clinicId, ownerId);
    if (!client) throw new NotFoundError('Owner not found');
    return client;
  }
}

function vetClinic(actor: Actor): string {
  if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff manage owners');
  return clinicFor(actor, undefined);
}
