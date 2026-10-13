import {
  insideOpeningHours,
  isAllowedDuration,
  MIN_LEAD_MS,
  overlaps,
  OWNER_CANCEL_WINDOW_MS,
} from '../common/booking.js'
import { TriageAgent } from '../common/ai/agents/triage.agent.js'
import type { ModelProvider } from '../common/ai/provider.js'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../common/errors.js'
import { formatWhen } from '../common/notify-text.js'
import { MINUTE_MS, type Clock } from '../common/time.js'
import type {
  AppointmentFilters,
  AppointmentsRepo,
  AppointmentView,
} from '../domain/repositories/appointments.repository.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { RecordsRepo } from '../domain/repositories/records.repository.js'
import type { UsersRepo } from '../domain/repositories/users.repository.js'
import type { Appointment, AppointmentStatus } from '../domain/schema/appointments.js'
import type { Owner } from '../domain/schema/owners.js'
import type { RecordRow } from '../domain/schema/records.js'
import type { NotificationsService } from './notifications.service.js'

export type Actor = { sub: string; role: 'owner' | 'vet' | 'admin'; clinicId?: string }

export type CreateAppointmentInput = {
  petId: string
  vetUserId: string
  startsAt: string
  durationMinutes: number
  reason: string
}
export type ListFilters = { mine?: boolean; status?: AppointmentStatus; from?: string; to?: string }
/** What the portals display: the row plus pet, owner and vet names. */
export type AppointmentDetail = AppointmentView

/** Pre-visit brief (section 7), generated on demand and never stored. */
export type Brief = {
  appointment: AppointmentView
  reason: string
  triageNote: string | null
  urgency: 'routine' | 'soon' | 'urgent' | null
  lastRecords: RecordRow[]
  dueVaccinations: { recordId: string; vaccine: string; nextDueAt: string; overdue: boolean }[]
  lastWeight: {
    kg: number
    occurredAt: Date
    trend: 'up' | 'down' | 'stable' | null
    deltaKg: number | null
  } | null
}

const BRIEF_RECORDS = 5
const DUE_WINDOW_DAYS = 30

/** The status machine (section 7): requested → confirmed | cancelled; confirmed → completed | cancelled | no_show. */
const TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
}

export class AppointmentsService {
  private readonly triage: TriageAgent

  constructor(
    private readonly appointments: AppointmentsRepo,
    private readonly pets: PetsRepo,
    private readonly users: UsersRepo,
    private readonly clinics: ClinicsRepo,
    private readonly owners: OwnersRepo,
    private readonly records: RecordsRepo,
    private readonly notifications: NotificationsService,
    provider: ModelProvider,
    private readonly clock: Clock,
  ) {
    this.triage = new TriageAgent(provider)
  }

  /**
   * Books at the owner's clinic: the pet must be theirs, the vet active staff of the clinic, the slot inside
   * opening hours, at least 1 hour ahead, 15/30/60 minutes, and free for that vet. Status starts as requested.
   */
  async create(actor: Actor, input: CreateAppointmentInput): Promise<AppointmentView> {
    const owner = await this.ownerOf(actor)
    const pet = await this.pets.findById(owner.clinicId, input.petId)
    if (!pet) throw new NotFoundError('Pet not found')
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner')
    if (pet.archivedAt)
      throw new ValidationError('Archived pets cannot be booked', [
        { path: 'petId', message: 'Pet is archived' },
      ])

    const vet = await this.users.findVet(owner.clinicId, input.vetUserId)
    if (!vet || !vet.isActive) {
      throw new ValidationError('The vet must be active staff of your clinic', [
        { path: 'vetUserId', message: 'Not an active vet at this clinic' },
      ])
    }
    if (!isAllowedDuration(input.durationMinutes)) {
      throw new ValidationError('Duration must be 15, 30 or 60 minutes', [
        { path: 'durationMinutes', message: 'Invalid' },
      ])
    }
    const startsAt = new Date(input.startsAt)
    if (Number.isNaN(startsAt.getTime()))
      throw new ValidationError('Invalid start', [{ path: 'startsAt', message: 'Not a valid date-time' }])
    const endsAt = new Date(startsAt.getTime() + input.durationMinutes * MINUTE_MS)
    const now = this.clock.now()
    if (startsAt.getTime() < now.getTime() + MIN_LEAD_MS) {
      throw new ValidationError('Appointments must start at least 1 hour from now', [
        { path: 'startsAt', message: 'Too soon' },
      ])
    }
    const clinic = await this.clinics.findById(owner.clinicId)
    if (!clinic || !clinic.isActive) throw new ValidationError('Clinic is not active')
    if (!insideOpeningHours(clinic, startsAt, endsAt)) {
      throw new ValidationError('Outside the clinic opening hours', [
        { path: 'startsAt', message: 'Clinic is closed at this time' },
      ])
    }
    const clashes = await this.appointments.findOpenForVetBetween(owner.clinicId, vet.id, startsAt, endsAt)
    if (clashes.some((c) => overlaps(startsAt, endsAt, c.startsAt, c.endsAt))) {
      throw new ConflictError('The vet is already booked at this time', [
        { path: 'startsAt', message: 'Slot taken' },
      ])
    }
    const reason = input.reason.trim()
    if (!reason) throw new ValidationError('A reason is required', [{ path: 'reason', message: 'Required' }])

    const created = await this.appointments.create({
      petId: pet.id,
      clinicId: owner.clinicId,
      vetUserId: vet.id,
      startsAt,
      endsAt,
      status: 'requested',
      reason,
    })
    // Triage (section 7): sets urgency and triage_note from the free-text reason; a failure never blocks booking.
    const triage = await this.triage.run({
      reason,
      species: pet.species,
      ageYears: ageInYears(pet.birthDate, now),
    })
    if (triage)
      await this.appointments.update(owner.clinicId, created.id, {
        urgency: triage.urgency,
        triageNote: triage.note,
      })
    const view = await this.view(owner.clinicId, created.id)
    // Emits appointment.requested to the assigned vet (section 12.4); recipient derived from the entity.
    await this.notifications.notify({
      clinicId: view.appointment.clinicId,
      recipientUserId: view.appointment.vetUserId,
      kind: 'appointment.requested',
      title: `New booking: ${view.petName}, ${formatWhen(view.appointment.startsAt, clinic.timezone)}`,
      body: `${view.ownerDisplayName} requested an appointment for ${view.petName}: ${reason}`,
      data: { petId: view.appointment.petId, appointmentId: view.appointment.id },
    })
    return view
  }

  /** Owner: own pets' appointments. Vet: own clinic (mine = assigned to me). Admin: ?clinicId required plus filters. */
  async list(
    actor: Actor,
    filters: ListFilters,
    clinicIdForAdmin: string | undefined,
  ): Promise<AppointmentView[]> {
    const repoFilters: AppointmentFilters = {}
    if (filters.status) repoFilters.status = filters.status
    if (filters.from) repoFilters.from = new Date(filters.from)
    if (filters.to) repoFilters.to = new Date(filters.to)
    if (actor.role === 'owner') {
      const owner = await this.ownerOf(actor)
      return this.appointments.listForOwner(owner.clinicId, owner.id, repoFilters)
    }
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    if (actor.role === 'vet' && filters.mine) repoFilters.vetUserId = actor.sub
    return this.appointments.listForClinic(clinicId, repoFilters)
  }

  /** One appointment: owner of the pet, any vet of the clinic, or an admin naming the clinic. */
  async get(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    const view = await this.appointments.findView(clinicId, id)
    if (!view) throw new NotFoundError('Appointment not found')
    if (actor.role === 'owner') {
      const owner = await this.ownerOf(actor)
      if (view.ownerId !== owner.id) throw new ForbiddenError('This appointment belongs to another owner')
    }
    return view
  }

  /** requested → confirmed, by a vet of the clinic or an admin. */
  async confirm(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    if (actor.role === 'owner') throw new ForbiddenError('Owners cannot confirm appointments')
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    const current = await this.require(clinicId, id)
    this.assertTransition(current, 'confirmed')
    const view = await this.apply(clinicId, id, { status: 'confirmed' })
    // Emits appointment.confirmed to the pet's owner (section 12.4).
    await this.notifications.notify({
      clinicId,
      recipientUserId: view.ownerUserId,
      kind: 'appointment.confirmed',
      title: `Confirmed: ${view.petName}, ${await this.when(clinicId, view.appointment.startsAt)} with ${view.vetDisplayName}`,
      body: `Your appointment for ${view.petName} has been confirmed by ${view.vetDisplayName}.`,
      data: { petId: view.appointment.petId, appointmentId: view.appointment.id },
    })
    return view
  }

  /**
   * Cancels an open appointment. Owners: their own pet's, until 2 hours before the start, reason optional.
   * Vets of the clinic and admins: any time, reason required.
   */
  async cancel(
    actor: Actor,
    id: string,
    reason: string | undefined,
    clinicIdForAdmin: string | undefined,
  ): Promise<AppointmentView> {
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    const current = await this.require(clinicId, id)
    this.assertTransition(current, 'cancelled')
    const trimmed = reason?.trim() ?? ''
    if (actor.role === 'owner') {
      const owner = await this.ownerOf(actor)
      const pet = await this.pets.findById(clinicId, current.petId)
      if (!pet || pet.ownerId !== owner.id)
        throw new ForbiddenError('This appointment belongs to another owner')
      if (current.startsAt.getTime() - this.clock.now().getTime() < OWNER_CANCEL_WINDOW_MS) {
        throw new ConflictError('Owners may cancel up to 2 hours before the start; please call the clinic')
      }
    } else if (!trimmed) {
      throw new ValidationError('A reason is required when staff cancel', [
        { path: 'reason', message: 'Required' },
      ])
    }
    const view = await this.apply(clinicId, id, {
      status: 'cancelled',
      cancelledByUserId: actor.sub,
      cancelReason: trimmed || null,
    })
    // Emits appointment.cancelled to the other party: owner cancels → vet; staff cancels → owner (section 12.4).
    const recipientUserId = actor.role === 'owner' ? view.appointment.vetUserId : view.ownerUserId
    await this.notifications.notify({
      clinicId,
      recipientUserId,
      kind: 'appointment.cancelled',
      title: `Cancelled: ${view.petName}, ${await this.when(clinicId, view.appointment.startsAt)}`,
      body: trimmed ? `Reason: ${trimmed}` : `The appointment for ${view.petName} was cancelled.`,
      data: { petId: view.appointment.petId, appointmentId: view.appointment.id },
    })
    return view
  }

  /** confirmed → completed, only by the assigned vet. */
  async complete(actor: Actor, id: string): Promise<AppointmentView> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only the assigned vet can complete an appointment')
    const clinicId = this.clinicFor(actor, undefined)
    const current = await this.require(clinicId, id)
    if (current.vetUserId !== actor.sub)
      throw new ForbiddenError('Only the assigned vet can complete an appointment')
    this.assertTransition(current, 'completed')
    const view = await this.apply(clinicId, id, { status: 'completed' })
    // Emits appointment.completed to the pet's owner (section 12.4).
    await this.notifications.notify({
      clinicId,
      recipientUserId: view.ownerUserId,
      kind: 'appointment.completed',
      title: `Visit summary for ${view.petName} is ready`,
      body: `${view.vetDisplayName} completed the visit for ${view.petName}.`,
      data: { petId: view.appointment.petId, appointmentId: view.appointment.id },
    })
    return view
  }

  /** confirmed → no_show, by a vet of the clinic or an admin. */
  async noShow(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    if (actor.role === 'owner') throw new ForbiddenError('Owners cannot mark no-shows')
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    const current = await this.require(clinicId, id)
    this.assertTransition(current, 'no_show')
    return this.apply(clinicId, id, { status: 'no_show' })
  }

  /**
   * Vet of the clinic only: the owner's reason, triage note, the last 5 records, vaccinations due within 30 days
   * (or overdue), and the last weight with its trend. Computed on demand, nothing stored (section 7).
   */
  async brief(actor: Actor, id: string): Promise<Brief> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets see the pre-visit brief')
    const clinicId = this.clinicFor(actor, undefined)
    const view = await this.appointments.findView(clinicId, id)
    if (!view) throw new NotFoundError('Appointment not found')
    const rows = await this.appointments.findById(clinicId, id)
    void rows
    const records = await this.records.listByPet(clinicId, view.appointment.petId, 200)
    return {
      appointment: view,
      reason: view.appointment.reason,
      triageNote: view.appointment.triageNote,
      urgency: view.appointment.urgency,
      lastRecords: records.slice(0, BRIEF_RECORDS),
      dueVaccinations: dueVaccinations(records, this.clock.now()),
      lastWeight: weightTrend(records),
    }
  }

  // ---- helpers ----------------------------------------------------------------------------------

  private assertTransition(current: Appointment, next: AppointmentStatus): void {
    if (!TRANSITIONS[current.status].includes(next)) {
      throw new ConflictError(`Cannot move an appointment from ${current.status} to ${next}`)
    }
  }

  private async require(clinicId: string, id: string): Promise<Appointment> {
    const current = await this.appointments.findById(clinicId, id)
    if (!current) throw new NotFoundError('Appointment not found')
    return current
  }

  private async apply(clinicId: string, id: string, patch: Partial<Appointment>): Promise<AppointmentView> {
    const updated = await this.appointments.update(clinicId, id, patch)
    if (!updated) throw new NotFoundError('Appointment not found')
    return this.view(clinicId, id)
  }

  private async when(clinicId: string, at: Date): Promise<string> {
    const clinic = await this.clinics.findById(clinicId)
    return formatWhen(at, clinic?.timezone ?? 'UTC')
  }

  private async view(clinicId: string, id: string): Promise<AppointmentView> {
    const view = await this.appointments.findView(clinicId, id)
    if (!view) throw new NotFoundError('Appointment not found')
    return view
  }

  private clinicFor(actor: Actor, clinicIdForAdmin: string | undefined): string {
    if (actor.role === 'admin') {
      if (!clinicIdForAdmin)
        throw new ValidationError('clinicId is required for admins', [
          { path: 'clinicId', message: 'Required' },
        ])
      return clinicIdForAdmin
    }
    if (!actor.clinicId) throw new ForbiddenError('No clinic in token')
    return actor.clinicId
  }

  private async ownerOf(actor: Actor): Promise<Owner> {
    if (actor.role !== 'owner' || !actor.clinicId) throw new ForbiddenError('Owner account required')
    const owner = await this.owners.findByUserId(actor.clinicId, actor.sub)
    if (!owner) throw new ForbiddenError('Owner profile not found')
    return owner
  }
}

/** Whole years between a `YYYY-MM-DD` birth date and now, or null when unknown. */
export function ageInYears(birthDate: string | null, now: Date): number | null {
  if (!birthDate) return null
  const [y, m, d] = birthDate.split('-').map(Number)
  if (!y || !m || !d) return null
  let age = now.getUTCFullYear() - y
  if (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d)) age--
  return Math.max(age, 0)
}

/** Vaccinations whose nextDueAt is already past or within the next 30 days, soonest first. */
export function dueVaccinations(records: RecordRow[], now: Date): Brief['dueVaccinations'] {
  const today = now.toISOString().slice(0, 10)
  const horizon = new Date(now.getTime() + DUE_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10)
  const out: Brief['dueVaccinations'] = []
  for (const r of records) {
    if (r.kind !== 'vaccination' || !('vaccine' in r.data) || !r.data.nextDueAt) continue
    if (r.data.nextDueAt > horizon) continue
    out.push({
      recordId: r.id,
      vaccine: r.data.vaccine,
      nextDueAt: r.data.nextDueAt,
      overdue: r.data.nextDueAt < today,
    })
  }
  return out.sort((a, b) => a.nextDueAt.localeCompare(b.nextDueAt))
}

/** The most recent weight and how it moved against the one before (records arrive newest first). */
export function weightTrend(records: RecordRow[]): Brief['lastWeight'] {
  const weights = records
    .filter((r) => r.kind === 'weight' && 'kg' in r.data)
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
  const last = weights[0]
  if (!last || !('kg' in last.data)) return null
  const previous = weights[1]
  if (!previous || !('kg' in previous.data))
    return { kg: last.data.kg, occurredAt: last.occurredAt, trend: null, deltaKg: null }
  const delta = Math.round((last.data.kg - previous.data.kg) * 10) / 10
  const trend = Math.abs(delta) < 0.1 ? 'stable' : delta > 0 ? 'up' : 'down'
  return { kg: last.data.kg, occurredAt: last.occurredAt, trend, deltaKg: delta }
}
