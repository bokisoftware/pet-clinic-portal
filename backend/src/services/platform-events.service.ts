import { Value } from '@sinclair/typebox/value'
import { Type, type Static } from '@sinclair/typebox'
import { formatWhen } from '../common/notify-text.js'
import type { Clock } from '../common/time.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { ConsumedEventsRepo } from '../domain/repositories/outbox.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { NotificationsService } from './notifications.service.js'

const Envelope = Type.Object({
  specversion: Type.Literal('1.0'),
  id: Type.String({ minLength: 1 }),
  type: Type.String(),
  time: Type.String(),
  subject: Type.String(),
  data: Type.Record(Type.String(), Type.Unknown()),
})

const InvoiceIssued = Type.Object({
  invoiceId: Type.String(),
  invoiceNumber: Type.String(),
  clinicId: Type.String(),
  petId: Type.String(),
  ownerUserId: Type.String(),
  totalCents: Type.Integer(),
  currency: Type.String(),
})

const WeightAnomaly = Type.Object({
  petId: Type.String(),
  clinicId: Type.String(),
  ownerUserId: Type.String(),
  latestKg: Type.Number(),
  deltaPct: Type.Number(),
})

const NoShowRisk = Type.Object({
  appointmentId: Type.String(),
  clinicId: Type.String(),
  vetUserId: Type.String(),
  startsAt: Type.String(),
  probability: Type.Number(),
})

export type PlatformEventOutcome = 'handled' | 'duplicate' | 'stale' | 'ignored' | 'invalid'

export const NOTIFY_WITHIN_MS = 7 * 24 * 60 * 60 * 1000

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100)
}

export class PlatformEventsService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly consumed: ConsumedEventsRepo,
    private readonly pets: PetsRepo,
    private readonly clinics: ClinicsRepo,
    private readonly clock: Clock,
  ) {}

  async handle(raw: string): Promise<PlatformEventOutcome> {
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return 'invalid'
    }
    if (!Value.Check(Envelope, parsed)) return 'invalid'
    const event = parsed
    const known =
      event.type === 'petportal.invoice.issued.v1' ||
      event.type === 'petportal.insight.weight_anomaly.v1' ||
      event.type === 'petportal.insight.no_show_risk.v1'
    if (!known) return 'ignored'
    const at = Date.parse(event.time)
    if (Number.isNaN(at) || this.clock.now().getTime() - at > NOTIFY_WITHIN_MS) return 'stale'
    if (!(await this.consumed.markConsumed(event.id, event.type))) return 'duplicate'

    if (event.type === 'petportal.invoice.issued.v1') return this.invoiceIssued(event.id, event.data)
    if (event.type === 'petportal.insight.weight_anomaly.v1') return this.weightAnomaly(event.id, event.data)
    return this.noShowRisk(event.id, event.data)
  }

  private async invoiceIssued(eventId: string, data: unknown): Promise<PlatformEventOutcome> {
    if (!Value.Check(InvoiceIssued, data)) return 'invalid'
    const pet = await this.pets.findById(data.clinicId, data.petId)
    await this.notifications.notify({
      clinicId: data.clinicId,
      recipientUserId: data.ownerUserId,
      kind: 'invoice.issued',
      title: pet ? `Invoice for ${pet.name}` : 'New invoice',
      body: `${data.invoiceNumber}: ${formatMoney(data.totalCents, data.currency)}`,
      data: { invoiceId: data.invoiceId, petId: data.petId },
      dedupeKey: `event:${eventId}`,
    })
    return 'handled'
  }

  private async weightAnomaly(eventId: string, data: unknown): Promise<PlatformEventOutcome> {
    if (!Value.Check(WeightAnomaly, data)) return 'invalid'
    const pet = await this.pets.findById(data.clinicId, data.petId)
    if (!pet) return 'ignored'
    const direction = data.deltaPct > 0 ? 'above' : 'below'
    await this.notifications.notify({
      clinicId: data.clinicId,
      recipientUserId: data.ownerUserId,
      kind: 'insight.weight_anomaly',
      title: `${pet.name}'s weight changed`,
      body: `${data.latestKg} kg is ${Math.abs(data.deltaPct).toFixed(1)}% ${direction} the usual trend. A check-up can rule out a problem.`,
      data: { petId: data.petId },
      dedupeKey: `event:${eventId}`,
    })
    return 'handled'
  }

  private async noShowRisk(eventId: string, data: unknown): Promise<PlatformEventOutcome> {
    if (!Value.Check(NoShowRisk, data)) return 'invalid'
    const clinic = await this.clinics.findById(data.clinicId)
    if (!clinic) return 'ignored'
    await this.notifications.notify({
      clinicId: data.clinicId,
      recipientUserId: data.vetUserId,
      kind: 'insight.no_show_risk',
      title: 'Likely no-show',
      body: `${formatWhen(new Date(data.startsAt), clinic.timezone)}: ${Math.round(data.probability * 100)}% chance the patient does not come. A reminder call helps.`,
      data: { appointmentId: data.appointmentId },
      dedupeKey: `event:${eventId}`,
    })
    return 'handled'
  }
}

export type PlatformEventsInput = Static<typeof Envelope>
