import bcrypt from 'bcryptjs'
import {
  isAllowedDuration,
  MIN_LEAD_MS,
  openingWindow,
  overlaps,
  SLOT_STEP_MS,
  type DurationMinutes,
} from '../common/booking.js'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../common/errors.js'
import { formatWhen } from '../common/notify-text.js'
import { MINUTE_MS, type Clock } from '../common/time.js'
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { UsersRepo } from '../domain/repositories/users.repository.js'
import type { Appointment } from '../domain/schema/appointments.js'
import type { Clinic, OpeningHours } from '../domain/schema/clinics.js'
import type { User } from '../domain/schema/users.js'
import type { NotificationsService } from './notifications.service.js'

export type Actor = { sub: string; role: 'owner' | 'vet' | 'admin'; clinicId?: string }

export type StaffMember = { id: string; displayName: string; specialties: string[] }
export type StaffDetail = StaffMember & { email: string; isActive: boolean; clinicId: string }

export type CreateClinicInput = {
  slug: string
  name: string
  address: string
  timezone: string
  openingHours: OpeningHours
}
export type UpdateClinicInput = Partial<CreateClinicInput>
export type CreateStaffInput = {
  email: string
  password: string
  displayName: string
  specialties?: string[]
}
export type UpdateStaffInput = { displayName?: string; specialties?: string[] }
export type Slot = { startsAt: Date; endsAt: Date }
export type Availability = {
  date: string
  timezone: string
  vetUserId: string
  durationMinutes: number
  slots: Slot[]
}

export type DeactivationResult = {
  clinic: Clinic
  deactivatedUsers: number
  cancelledAppointments: Appointment[]
}
export type StaffDeactivationResult = { staff: StaffDetail; cancelledAppointments: Appointment[] }

const BCRYPT_ROUNDS = 10
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export class ClinicsService {
  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly users: UsersRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  // ---- read side --------------------------------------------------------------------------

  /** Public clinic by slug; 404 when unknown. */
  async getBySlug(slug: string): Promise<Clinic> {
    const clinic = await this.clinics.findBySlug(slug)
    if (!clinic) throw new NotFoundError('Clinic not found')
    return clinic
  }

  /** Clinic by id; 404 when unknown. Admin routes address clinics by id. */
  async getById(id: string): Promise<Clinic> {
    const clinic = await this.clinics.findById(id)
    if (!clinic) throw new NotFoundError('Clinic not found')
    return clinic
  }

  /** Public list of the clinic's active vets (id, displayName, specialties). */
  async listStaff(slug: string): Promise<StaffMember[]> {
    const clinic = await this.getBySlug(slug)
    const vets = await this.users.listActiveVets(clinic.id)
    return vets.map(toStaffMember)
  }

  // ---- clinics (admin) ----------------------------------------------------------------------

  /** Creates a clinic; slug must be unique and kebab-case, timezone must be a valid IANA name. */
  async create(input: CreateClinicInput): Promise<Clinic> {
    validateClinicFields(input)
    if (await this.clinics.findBySlug(input.slug)) {
      throw new ConflictError('A clinic with this slug already exists', [
        { path: 'slug', message: 'Already taken' },
      ])
    }
    return this.clinics.create({ ...input, isActive: true })
  }

  /**
   * Admins update any clinic; vets update their own (clinic settings, ADR 0009). The slug is the owner-portal
   * name (/portal/<slug>) and must stay unique and kebab-case.
   */
  async update(id: string, patch: UpdateClinicInput, actor: Actor): Promise<Clinic> {
    if (actor.role === 'vet' && actor.clinicId !== id)
      throw new ForbiddenError('Vets may only update their own clinic')
    if (actor.role === 'owner') throw new ForbiddenError('Owners cannot update a clinic')
    await this.getById(id)
    validateClinicFields(patch)
    if (patch.slug !== undefined) {
      const taken = await this.clinics.findBySlug(patch.slug)
      if (taken && taken.id !== id) {
        throw new ConflictError('A clinic with this name already exists', [
          { path: 'slug', message: 'Already taken' },
        ])
      }
    }
    const updated = await this.clinics.update(id, patch)
    if (!updated) throw new NotFoundError('Clinic not found')
    return updated
  }

  /** Deactivates a clinic, its staff and owners, and cancels its open appointments (section 7). */
  async deactivate(id: string, actor: Actor): Promise<DeactivationResult> {
    await this.getById(id)
    const clinic = await this.clinics.update(id, { isActive: false })
    if (!clinic) throw new NotFoundError('Clinic not found')
    const deactivatedUsers = await this.users.deactivateAllInClinic(id)
    const cancelledAppointments = await this.appointments.cancelOpenInClinic(
      id,
      actor.sub,
      'Clinic deactivated',
    )
    await this.notifyCancelled(clinic, cancelledAppointments)
    return { clinic, deactivatedUsers, cancelledAppointments }
  }

  // ---- staff ----------------------------------------------------------------------------------

  /** Creates a vet user in the clinic; the email must be unused within that clinic. */
  async createStaff(clinicId: string, input: CreateStaffInput): Promise<StaffDetail> {
    const clinic = await this.getById(clinicId)
    if (!clinic.isActive) throw new ValidationError('Clinic is deactivated')
    const email = input.email.trim().toLowerCase()
    if (
      (await this.users.findStaffOrOwnerByEmail(clinic.id, email)) ||
      (await this.users.findVetByEmail(email))
    ) {
      throw new ConflictError('A staff account with this email already exists', [
        { path: 'email', message: 'Already in use' },
      ])
    }
    const user = await this.users.create({
      clinicId: clinic.id,
      email,
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
      role: 'vet',
      displayName: input.displayName.trim(),
      specialties: input.specialties ?? [],
      isActive: true,
    })
    return toStaffDetail(user)
  }

  /** Admins update any staff member; a vet may update only their own profile and only within their clinic. */
  async updateStaff(
    clinicId: string,
    userId: string,
    patch: UpdateStaffInput,
    actor: Actor,
  ): Promise<StaffDetail> {
    if (actor.role === 'vet' && (actor.clinicId !== clinicId || actor.sub !== userId)) {
      throw new ForbiddenError('Vets may only update their own profile')
    }
    await this.getById(clinicId)
    const existing = await this.users.findVet(clinicId, userId)
    if (!existing) throw new NotFoundError('Staff member not found')
    const changes: { displayName?: string; specialties?: string[] } = {}
    if (patch.displayName !== undefined) changes.displayName = patch.displayName.trim()
    if (patch.specialties !== undefined) changes.specialties = patch.specialties
    const updated = await this.users.update(clinicId, userId, changes)
    if (!updated) throw new NotFoundError('Staff member not found')
    return toStaffDetail(updated)
  }

  /** Deactivates a vet and cancels that vet's open appointments (section 7). */
  async deactivateStaff(clinicId: string, userId: string, actor: Actor): Promise<StaffDeactivationResult> {
    await this.getById(clinicId)
    const existing = await this.users.findVet(clinicId, userId)
    if (!existing) throw new NotFoundError('Staff member not found')
    const updated = await this.users.update(clinicId, userId, { isActive: false })
    if (!updated) throw new NotFoundError('Staff member not found')
    const cancelledAppointments = await this.appointments.cancelOpenForVet(
      clinicId,
      userId,
      actor.sub,
      'Vet no longer available',
    )
    const clinic = await this.getById(clinicId)
    await this.notifyCancelled(clinic, cancelledAppointments)
    return { staff: toStaffDetail(updated), cancelledAppointments }
  }

  /** Emits appointment.cancelled to each affected pet's owner (section 12.4, staff/clinic deactivation). */
  private async notifyCancelled(clinic: Clinic, cancelled: Appointment[]): Promise<void> {
    for (const a of cancelled) {
      const pet = await this.pets.findById(clinic.id, a.petId)
      const owner = pet ? await this.owners.findById(clinic.id, pet.ownerId) : undefined
      if (!pet || !owner) continue
      await this.notifications.notify({
        clinicId: clinic.id,
        recipientUserId: owner.userId,
        kind: 'appointment.cancelled',
        title: `Cancelled: ${pet.name}, ${formatWhen(a.startsAt, clinic.timezone)}`,
        body: `${a.cancelReason ?? 'Cancelled by the clinic'}. Please book again.`,
        data: { petId: pet.id, appointmentId: a.id },
      })
    }
  }

  // ---- availability ---------------------------------------------------------------------------

  /** Free slots of a vet on a date: opening hours minus open bookings, starting at least 1 hour from now. */
  async availability(
    slug: string,
    vetUserId: string,
    date: string,
    durationMinutes: number,
  ): Promise<Availability> {
    const clinic = await this.getBySlug(slug)
    const vet = await this.users.findVet(clinic.id, vetUserId)
    if (!vet || !vet.isActive) throw new NotFoundError('Vet not found at this clinic')
    if (!isAllowedDuration(durationMinutes)) {
      throw new ValidationError('Duration must be 15, 30 or 60 minutes', [
        { path: 'durationMinutes', message: 'Invalid' },
      ])
    }
    const slots = await this.freeSlots(clinic, vetUserId, date, durationMinutes)
    return { date, timezone: clinic.timezone, vetUserId, durationMinutes, slots }
  }

  /** Slots at 15-minute steps inside opening hours that fit the duration and overlap no open booking. */
  async freeSlots(
    clinic: Clinic,
    vetUserId: string,
    date: string,
    durationMinutes: DurationMinutes,
  ): Promise<Slot[]> {
    const window = openingWindow(clinic, date)
    if (!window) return []
    const booked = await this.appointments.findOpenForVetBetween(
      clinic.id,
      vetUserId,
      window.open,
      window.close,
    )
    const earliest = new Date(this.clock.now().getTime() + MIN_LEAD_MS)
    const durationMs = durationMinutes * MINUTE_MS
    const slots: Slot[] = []
    for (let t = window.open.getTime(); t + durationMs <= window.close.getTime(); t += SLOT_STEP_MS) {
      const startsAt = new Date(t)
      const endsAt = new Date(t + durationMs)
      if (startsAt < earliest) continue
      if (booked.some((b) => overlaps(startsAt, endsAt, b.startsAt, b.endsAt))) continue
      slots.push({ startsAt, endsAt })
    }
    return slots
  }
}

function validateClinicFields(input: Partial<CreateClinicInput>): void {
  const details: { path: string; message: string }[] = []
  if (input.slug !== undefined && !SLUG.test(input.slug))
    details.push({ path: 'slug', message: 'Use lowercase letters, digits and dashes' })
  if (input.timezone !== undefined && !isValidTimeZone(input.timezone))
    details.push({ path: 'timezone', message: 'Not an IANA time zone' })
  if (input.openingHours !== undefined) {
    for (const [day, hours] of Object.entries(input.openingHours)) {
      if (hours && hours.open >= hours.close)
        details.push({ path: `openingHours.${day}`, message: 'open must be before close' })
    }
  }
  if (details.length > 0) throw new ValidationError('Invalid clinic', details)
}

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

function toStaffMember(u: User): StaffMember {
  return { id: u.id, displayName: u.displayName, specialties: u.specialties ?? [] }
}

function toStaffDetail(u: User): StaffDetail {
  if (u.clinicId === null) throw new Error('staff member without clinic')
  return { ...toStaffMember(u), email: u.email, isActive: u.isActive, clinicId: u.clinicId }
}
