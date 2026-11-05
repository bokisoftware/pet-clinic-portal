import {
  CampaignDraftAgent,
  type CampaignDraft,
  type CampaignPath,
} from '../common/ai/agents/campaign-draft.agent.js';
import type { ModelProvider } from '../common/ai/provider.js';
import type { Actor } from '../common/actor.js';
import { ForbiddenError, NotFoundError } from '../common/errors.js';
import { addDays, utcDateIso, type Clock } from '../common/time.js';
import type {
  AudienceFilter,
  AudienceRecipient,
  CampaignAudienceRepo,
} from '../domain/repositories/campaign-audience.repository.js';
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js';
import type { UsersRepo } from '../domain/repositories/users.repository.js';
import { petSpecies, type PetSpecies } from '../domain/schema/pets.js';
import type { UserRole } from '../domain/schema/users.js';

export const VACCINATION_DUE_WINDOW_DAYS = 30;
export const DRAFT_NO_VISIT_MONTHS = [3, 6, 12, 24] as const;

export type Audience = { clinicName: string; recipients: AudienceRecipient[] };

export type Contact = {
  userId: string;
  email: string;
  displayName: string;
  role: UserRole;
  clinicId: string | null;
  clinicName: string | null;
  isManager: boolean;
  isActive: boolean;
};

export function monthsBefore(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() - months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return result;
}

export function ownerPortalPaths(clinicSlug: string): CampaignPath[] {
  const base = `/portal/${clinicSlug}`;
  return [
    { label: 'Book a visit', path: `${base}/appointments/new` },
    { label: 'Pets', path: `${base}/pets` },
    { label: 'Appointments', path: `${base}/appointments` },
    { label: 'Invoices', path: `${base}/invoices` },
    { label: 'Messages', path: `${base}/messages` },
    { label: 'Assistant', path: `${base}/assistant` },
  ];
}

export class CampaignsService {
  private readonly agent: CampaignDraftAgent;

  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly users: UsersRepo,
    private readonly audience: CampaignAudienceRepo,
    provider: ModelProvider,
    private readonly clock: Clock,
  ) {
    this.agent = new CampaignDraftAgent(provider);
  }

  async resolveAudience(clinicId: string, filter: AudienceFilter): Promise<Audience> {
    const clinic = await this.clinics.findById(clinicId);
    if (!clinic) throw new NotFoundError('Clinic not found');
    const now = this.clock.now();
    const recipients = await this.audience.findRecipients({
      clinicId,
      filter,
      now,
      vaccinationDueBy: utcDateIso(addDays(now, VACCINATION_DUE_WINDOW_DAYS)),
      lastVisitAfter:
        filter.noVisitForMonths === undefined ? null : monthsBefore(now, filter.noVisitForMonths),
    });
    return { clinicName: clinic.name, recipients };
  }

  async contact(userId: string): Promise<Contact> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    const clinic = user.clinicId === null ? undefined : await this.clinics.findById(user.clinicId);
    return {
      userId: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      clinicId: user.clinicId,
      clinicName: clinic?.name ?? null,
      isManager: user.isManager,
      isActive: user.isActive,
    };
  }

  async draft(actor: Actor, clinicId: string, goal: string): Promise<CampaignDraft<PetSpecies>> {
    await this.requireCampaignManager(actor, clinicId);
    const clinic = await this.clinics.findById(clinicId);
    if (!clinic) throw new NotFoundError('Clinic not found');
    return this.agent.run({
      clinicName: clinic.name,
      goal: goal.trim(),
      paths: ownerPortalPaths(clinic.slug),
      audience: { species: petSpecies.enumValues, noVisitForMonths: DRAFT_NO_VISIT_MONTHS },
    });
  }

  private async requireCampaignManager(actor: Actor, clinicId: string): Promise<void> {
    if (actor.role === 'admin') return;
    if (actor.role === 'vet' && actor.clinicId === clinicId) {
      const user = await this.users.findById(actor.sub);
      if (user?.isManager === true && user.isActive) return;
    }
    throw new ForbiddenError('Only an administrator or the clinic manager can run campaigns');
  }
}
