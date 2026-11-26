import { Type } from '@sinclair/typebox';
import { formatAmount } from '../../common/clients/billing-client.js';
import { matches } from '../../common/http/validation.js';
import { Id } from '../../common/schema.js';
import { formatWhen } from '../../common/notify-text.js';
import { DAY_MS, type Clock } from '../../common/time.js';
import type { AppointmentsRepo } from '../appointments/appointments.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { ConsumedEventsRepo } from './outbox.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { Pet } from '../../db/schema/pets.js';
import type { NotificationsService, Notice } from '../notifications/notifications.service.js';

const Envelope = Type.Object({
  specversion: Type.Literal('1.0'),
  id: Id,
  type: Type.String(),
  time: Type.String(),
  subject: Type.String(),
  data: Type.Record(Type.String(), Type.Unknown()),
});

const InvoiceIssued = Type.Object({
  invoiceId: Id,
  invoiceNumber: Type.String(),
  clinicId: Id,
  petId: Id,
  ownerUserId: Id,
  totalCents: Type.Integer(),
  currency: Type.String(),
});

const WeightAnomaly = Type.Object({
  petId: Id,
  clinicId: Id,
  ownerUserId: Id,
  latestKg: Type.Number(),
  deltaPct: Type.Number(),
});

const NoShowRisk = Type.Object({
  appointmentId: Id,
  clinicId: Id,
  vetUserId: Id,
  startsAt: Type.String(),
  probability: Type.Number(),
});

const CampaignMessage = Type.Object({
  deliveryId: Id,
  campaignId: Id,
  clinicId: Id,
  userId: Id,
  title: Type.String({ minLength: 1, maxLength: 200 }),
  body: Type.String({ maxLength: 5000 }),
  link: Type.Union([Type.String({ maxLength: 2000 }), Type.Null()]),
});

export type PlatformEventOutcome = 'handled' | 'duplicate' | 'stale' | 'ignored' | 'invalid';

export const NOTIFY_WITHIN_MS = 7 * DAY_MS;
export const NO_SHOW_ALERT_AHEAD_MS = 7 * DAY_MS;

type EventHandler = (data: unknown) => Promise<Notice | PlatformEventOutcome>;

export type PlatformEventsDeps = {
  notifications: NotificationsService;
  consumed: ConsumedEventsRepo;
  pets: PetsRepo;
  owners: OwnersRepo;
  appointments: AppointmentsRepo;
  clinics: ClinicsRepo;
  clock: Clock;
  users: Pick<UsersRepo, 'findById'>;
};

export class PlatformEventsService {
  constructor(private readonly deps: PlatformEventsDeps) {}

  private readonly handlers = new Map<string, EventHandler>([
    ['petportal.invoice.issued.v1', (data) => this.invoiceIssued(data)],
    ['petportal.insight.weight_anomaly.v1', (data) => this.weightAnomaly(data)],
    ['petportal.insight.no_show_risk.v1', (data) => this.noShowRisk(data)],
    ['petportal.campaign.message.v1', (data) => this.campaignMessage(data)],
  ]);

  handles(type: string): boolean {
    return this.handlers.has(type);
  }

  consumedTypes(): string[] {
    return [...this.handlers.keys()];
  }

  async handle(raw: string): Promise<PlatformEventOutcome> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return 'invalid';
    }
    if (!matches(Envelope, parsed)) return 'invalid';
    const event = parsed;
    const handler = this.handlers.get(event.type);
    if (!handler) return 'ignored';
    const at = Date.parse(event.time);
    if (Number.isNaN(at) || this.deps.clock.now().getTime() - at > NOTIFY_WITHIN_MS) return 'stale';

    const notification = await handler(event.data);
    if (typeof notification === 'string') return notification;
    const created = await this.deps.notifications.deliver({
      ...notification,
      dedupeKey: `event:${event.id}`,
    });
    await this.deps.consumed.markConsumed(event.id, event.type);
    return created ? 'handled' : 'duplicate';
  }

  private async ownedPet(clinicId: string, petId: string, ownerUserId: string): Promise<Pet | undefined> {
    const pet = await this.deps.pets.findById(clinicId, petId);
    if (!pet) return undefined;
    const owner = await this.deps.owners.findById(clinicId, pet.ownerId);
    return owner?.userId === ownerUserId ? pet : undefined;
  }

  private async invoiceIssued(data: unknown): Promise<Notice | PlatformEventOutcome> {
    if (!matches(InvoiceIssued, data)) return 'invalid';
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

  private async weightAnomaly(data: unknown): Promise<Notice | PlatformEventOutcome> {
    if (!matches(WeightAnomaly, data)) return 'invalid';
    const pet = await this.ownedPet(data.clinicId, data.petId, data.ownerUserId);
    if (!pet) return 'ignored';
    const clinic = await this.deps.clinics.findById(data.clinicId);
    if (clinic?.aiOff.includes('weight_alerts')) return 'ignored';
    const direction = data.deltaPct > 0 ? 'above' : 'below';
    return {
      clinicId: data.clinicId,
      recipientUserId: data.ownerUserId,
      kind: 'insight.weight_anomaly',
      title: `${pet.name}'s weight changed`,
      body: `${data.latestKg} kg is ${Math.abs(data.deltaPct).toFixed(1)}% ${direction} the usual trend.`,
      data: { petId: data.petId },
    };
  }

  private async noShowRisk(data: unknown): Promise<Notice | PlatformEventOutcome> {
    if (!matches(NoShowRisk, data)) return 'invalid';
    const appointment = await this.deps.appointments.findById(data.clinicId, data.appointmentId);
    if (!appointment || appointment.vetUserId !== data.vetUserId) return 'ignored';
    if (appointment.startsAt.getTime() - this.deps.clock.now().getTime() > NO_SHOW_ALERT_AHEAD_MS)
      return 'ignored';
    const clinic = await this.deps.clinics.findById(data.clinicId);
    if (!clinic || clinic.aiOff.includes('no_show_risk')) return 'ignored';
    return {
      clinicId: data.clinicId,
      recipientUserId: data.vetUserId,
      kind: 'insight.no_show_risk',
      title: 'Likely no-show',
      body: `${formatWhen(appointment.startsAt, clinic.timezone)}: ${Math.round(data.probability * 100)}% chance the patient does not come.`,
      data: { appointmentId: data.appointmentId },
    };
  }

  private async campaignMessage(data: unknown): Promise<Notice | PlatformEventOutcome> {
    if (!matches(CampaignMessage, data)) return 'invalid';
    const user = await this.deps.users.findById(data.userId);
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
