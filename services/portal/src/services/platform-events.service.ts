import { Type } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import { formatAmount } from '../common/billing-client.js';
import { formatWhen } from '../common/notify-text.js';
import { DAY_MS, type Clock } from '../common/time.js';
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js';
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js';
import type { ConsumedEventsRepo } from '../domain/repositories/outbox.repository.js';
import type { OwnersRepo } from '../domain/repositories/owners.repository.js';
import type { PetsRepo } from '../domain/repositories/pets.repository.js';
import type { UsersRepo } from '../domain/repositories/users.repository.js';
import type { Pet } from '../domain/schema/pets.js';
import type { NotificationsService, NotifyInput } from './notifications.service.js';

const UUID = Type.String({
  pattern: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
});

const Envelope = Type.Object({
  specversion: Type.Literal('1.0'),
  id: UUID,
  type: Type.String(),
  time: Type.String(),
  subject: Type.String(),
  data: Type.Record(Type.String(), Type.Unknown()),
});

const InvoiceIssued = Type.Object({
  invoiceId: UUID,
  invoiceNumber: Type.String(),
  clinicId: UUID,
  petId: UUID,
  ownerUserId: UUID,
  totalCents: Type.Integer(),
  currency: Type.String(),
});

const WeightAnomaly = Type.Object({
  petId: UUID,
  clinicId: UUID,
  ownerUserId: UUID,
  latestKg: Type.Number(),
  deltaPct: Type.Number(),
});

const NoShowRisk = Type.Object({
  appointmentId: UUID,
  clinicId: UUID,
  vetUserId: UUID,
  startsAt: Type.String(),
  probability: Type.Number(),
});

const CampaignMessage = Type.Object({
  deliveryId: UUID,
  campaignId: UUID,
  clinicId: UUID,
  userId: UUID,
  title: Type.String({ minLength: 1, maxLength: 200 }),
  body: Type.String({ maxLength: 5000 }),
  link: Type.Union([Type.String({ maxLength: 2000 }), Type.Null()]),
});

export type PlatformEventOutcome = 'handled' | 'duplicate' | 'stale' | 'ignored' | 'invalid';

export const NOTIFY_WITHIN_MS = 7 * DAY_MS;

export class PlatformEventsService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly consumed: ConsumedEventsRepo,
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly clinics: ClinicsRepo,
    private readonly clock: Clock,
    private readonly users: Pick<UsersRepo, 'findById'>,
  ) {}

  async handle(raw: string): Promise<PlatformEventOutcome> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return 'invalid';
    }
    if (!Value.Check(Envelope, parsed)) return 'invalid';
    const event = parsed;
    const known =
      event.type === 'petportal.invoice.issued.v1' ||
      event.type === 'petportal.insight.weight_anomaly.v1' ||
      event.type === 'petportal.insight.no_show_risk.v1' ||
      event.type === 'petportal.campaign.message.v1';
    if (!known) return 'ignored';
    const at = Date.parse(event.time);
    if (Number.isNaN(at) || this.clock.now().getTime() - at > NOTIFY_WITHIN_MS) return 'stale';

    const notification =
      event.type === 'petportal.invoice.issued.v1'
        ? await this.invoiceIssued(event.data)
        : event.type === 'petportal.insight.weight_anomaly.v1'
          ? await this.weightAnomaly(event.data)
          : event.type === 'petportal.insight.no_show_risk.v1'
            ? await this.noShowRisk(event.data)
            : await this.campaignMessage(event.data);
    if (typeof notification === 'string') return notification;
    const created = await this.notifications.deliver({ ...notification, dedupeKey: `event:${event.id}` });
    await this.consumed.markConsumed(event.id, event.type);
    return created ? 'handled' : 'duplicate';
  }

  private async ownedPet(clinicId: string, petId: string, ownerUserId: string): Promise<Pet | undefined> {
    const pet = await this.pets.findById(clinicId, petId);
    if (!pet) return undefined;
    const owner = await this.owners.findById(clinicId, pet.ownerId);
    return owner?.userId === ownerUserId ? pet : undefined;
  }

  private async invoiceIssued(data: unknown): Promise<Omit<NotifyInput, 'dedupeKey'> | PlatformEventOutcome> {
    if (!Value.Check(InvoiceIssued, data)) return 'invalid';
    const pet = await this.ownedPet(data.clinicId, data.petId, data.ownerUserId);
    if (!pet) return 'ignored';
    return {
      clinicId: data.clinicId,
      recipientUserId: data.ownerUserId,
      kind: 'invoice.issued',
      title: `Invoice for ${pet.name}`,
      body: `${data.invoiceNumber}: ${formatAmount(data.totalCents, data.currency)}`,
      data: { invoiceId: data.invoiceId, petId: data.petId },
    };
  }

  private async weightAnomaly(data: unknown): Promise<Omit<NotifyInput, 'dedupeKey'> | PlatformEventOutcome> {
    if (!Value.Check(WeightAnomaly, data)) return 'invalid';
    const pet = await this.ownedPet(data.clinicId, data.petId, data.ownerUserId);
    if (!pet) return 'ignored';
    const direction = data.deltaPct > 0 ? 'above' : 'below';
    return {
      clinicId: data.clinicId,
      recipientUserId: data.ownerUserId,
      kind: 'insight.weight_anomaly',
      title: `${pet.name}'s weight changed`,
      body: `${data.latestKg} kg is ${Math.abs(data.deltaPct).toFixed(1)}% ${direction} the usual trend. A check-up can rule out a problem.`,
      data: { petId: data.petId },
    };
  }

  private async noShowRisk(data: unknown): Promise<Omit<NotifyInput, 'dedupeKey'> | PlatformEventOutcome> {
    if (!Value.Check(NoShowRisk, data)) return 'invalid';
    const appointment = await this.appointments.findById(data.clinicId, data.appointmentId);
    if (!appointment || appointment.vetUserId !== data.vetUserId) return 'ignored';
    const clinic = await this.clinics.findById(data.clinicId);
    if (!clinic) return 'ignored';
    return {
      clinicId: data.clinicId,
      recipientUserId: data.vetUserId,
      kind: 'insight.no_show_risk',
      title: 'Likely no-show',
      body: `${formatWhen(appointment.startsAt, clinic.timezone)}: ${Math.round(data.probability * 100)}% chance the patient does not come. A reminder call helps.`,
      data: { appointmentId: data.appointmentId },
    };
  }

  private async campaignMessage(
    data: unknown,
  ): Promise<Omit<NotifyInput, 'dedupeKey'> | PlatformEventOutcome> {
    if (!Value.Check(CampaignMessage, data)) return 'invalid';
    const user = await this.users.findById(data.userId);
    if (!user?.isActive) return 'ignored';
    return {
      clinicId: data.clinicId,
      recipientUserId: data.userId,
      kind: 'campaign.message',
      title: data.title,
      body: data.body,
      data: {
        deliveryId: data.deliveryId,
        campaignId: data.campaignId,
        title: data.title,
        body: data.body,
        link: data.link,
      },
    };
  }
}
