import { and, asc, desc, eq, gt, gte, inArray, lt, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { Db } from '../db.js'
import {
  appointments,
  type Appointment,
  type AppointmentStatus,
  type NewAppointment,
} from '../schema/appointments.js'
import { clinics } from '../schema/clinics.js'
import { owners } from '../schema/owners.js'
import { pets } from '../schema/pets.js'
import { users } from '../schema/users.js'
import { inClinic } from './_scoped.js'

export const OPEN_STATUSES = ['requested', 'confirmed'] as const

/** An appointment with the names the portals display. */
export type AppointmentView = {
  appointment: Appointment
  petName: string
  petSpecies: string
  ownerId: string
  ownerUserId: string
  ownerDisplayName: string
  vetDisplayName: string
}

/** A confirmed appointment starting in a window, with what the reminder needs (section 12.6). */
export type ConfirmedStarting = {
  appointmentId: string
  clinicId: string
  petId: string
  petName: string
  startsAt: Date
  ownerUserId: string
  timezone: string
}

export type AppointmentFilters = {
  vetUserId?: string
  status?: AppointmentStatus
  from?: Date
  to?: Date
}

export interface AppointmentsRepo {
  create(row: NewAppointment): Promise<Appointment>
  findById(clinicId: string, id: string): Promise<Appointment | undefined>
  findView(clinicId: string, id: string): Promise<AppointmentView | undefined>
  /** Appointments of every pet of one owner, soonest first. */
  listForOwner(clinicId: string, ownerId: string, filters?: AppointmentFilters): Promise<AppointmentView[]>
  /** Appointments of the clinic, soonest first, optionally one vet / one status / a time window. */
  listForClinic(clinicId: string, filters?: AppointmentFilters): Promise<AppointmentView[]>
  update(clinicId: string, id: string, patch: Partial<NewAppointment>): Promise<Appointment | undefined>
  /** Open (requested/confirmed) appointments of a vet overlapping [from, to). */
  findOpenForVetBetween(clinicId: string, vetUserId: string, from: Date, to: Date): Promise<Appointment[]>
  /** Cancels every open appointment of the clinic; returns the cancelled rows. */
  cancelOpenInClinic(clinicId: string, cancelledByUserId: string, reason: string): Promise<Appointment[]>
  /** Cancels every open appointment of one vet; returns the cancelled rows. */
  cancelOpenForVet(
    clinicId: string,
    vetUserId: string,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]>
  /** Cancels the open appointments of a pet that start after `after`; returns the cancelled rows. */
  cancelFutureForPet(
    clinicId: string,
    petId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]>
  /** Jobs only (section 12.6): confirmed appointments with starts_at in [from, to). */
  findConfirmedStartingAllClinics(from: Date, to: Date): Promise<ConfirmedStarting[]>
}

const vetUsers = alias(users, 'vet_users')
const ownerUsers = alias(users, 'owner_users')

function filterClauses(f: AppointmentFilters): (SQL | undefined)[] {
  return [
    f.vetUserId ? eq(appointments.vetUserId, f.vetUserId) : undefined,
    f.status ? eq(appointments.status, f.status) : undefined,
    f.from ? gte(appointments.startsAt, f.from) : undefined,
    f.to ? lt(appointments.startsAt, f.to) : undefined,
  ]
}

export class AppointmentsRepository implements AppointmentsRepo {
  constructor(private readonly db: Db) {}

  private viewQuery() {
    return this.db
      .select({
        appointment: appointments,
        petName: pets.name,
        petSpecies: pets.species,
        ownerId: owners.id,
        ownerUserId: owners.userId,
        ownerDisplayName: ownerUsers.displayName,
        vetDisplayName: vetUsers.displayName,
      })
      .from(appointments)
      .innerJoin(pets, eq(pets.id, appointments.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(ownerUsers, eq(ownerUsers.id, owners.userId))
      .innerJoin(vetUsers, eq(vetUsers.id, appointments.vetUserId))
  }

  async create(row: NewAppointment): Promise<Appointment> {
    const [created] = await this.db.insert(appointments).values(row).returning()
    if (!created) throw new Error('insert returned no row')
    return created
  }

  async findById(clinicId: string, id: string): Promise<Appointment | undefined> {
    const [row] = await this.db
      .select()
      .from(appointments)
      .where(inClinic(appointments, clinicId, eq(appointments.id, id)))
      .limit(1)
    return row
  }

  async findView(clinicId: string, id: string): Promise<AppointmentView | undefined> {
    const [row] = await this.viewQuery()
      .where(inClinic(appointments, clinicId, eq(appointments.id, id)))
      .limit(1)
    return row
  }

  async listForOwner(
    clinicId: string,
    ownerId: string,
    filters: AppointmentFilters = {},
  ): Promise<AppointmentView[]> {
    return this.viewQuery()
      .where(inClinic(appointments, clinicId, eq(pets.ownerId, ownerId), ...filterClauses(filters)))
      .orderBy(asc(appointments.startsAt), desc(appointments.createdAt))
  }

  async listForClinic(clinicId: string, filters: AppointmentFilters = {}): Promise<AppointmentView[]> {
    return this.viewQuery()
      .where(inClinic(appointments, clinicId, ...filterClauses(filters)))
      .orderBy(asc(appointments.startsAt), desc(appointments.createdAt))
  }

  async update(
    clinicId: string,
    id: string,
    patch: Partial<NewAppointment>,
  ): Promise<Appointment | undefined> {
    const [updated] = await this.db
      .update(appointments)
      .set(patch)
      .where(inClinic(appointments, clinicId, eq(appointments.id, id)))
      .returning()
    return updated
  }

  async findOpenForVetBetween(
    clinicId: string,
    vetUserId: string,
    from: Date,
    to: Date,
  ): Promise<Appointment[]> {
    return this.db
      .select()
      .from(appointments)
      .where(
        inClinic(
          appointments,
          clinicId,
          eq(appointments.vetUserId, vetUserId),
          inArray(appointments.status, [...OPEN_STATUSES]),
          lt(appointments.startsAt, to),
          gt(appointments.endsAt, from),
        ),
      )
      .orderBy(appointments.startsAt)
  }

  async cancelOpenInClinic(
    clinicId: string,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.db
      .update(appointments)
      .set({ status: 'cancelled', cancelledByUserId, cancelReason: reason })
      .where(inClinic(appointments, clinicId, inArray(appointments.status, [...OPEN_STATUSES])))
      .returning()
  }

  async cancelOpenForVet(
    clinicId: string,
    vetUserId: string,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.db
      .update(appointments)
      .set({ status: 'cancelled', cancelledByUserId, cancelReason: reason })
      .where(
        and(
          inClinic(appointments, clinicId, eq(appointments.vetUserId, vetUserId)),
          inArray(appointments.status, [...OPEN_STATUSES]),
        ),
      )
      .returning()
  }

  async cancelFutureForPet(
    clinicId: string,
    petId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.db
      .update(appointments)
      .set({ status: 'cancelled', cancelledByUserId, cancelReason: reason })
      .where(
        inClinic(
          appointments,
          clinicId,
          eq(appointments.petId, petId),
          inArray(appointments.status, [...OPEN_STATUSES]),
          gte(appointments.startsAt, after),
        ),
      )
      .returning()
  }

  async findConfirmedStartingAllClinics(from: Date, to: Date): Promise<ConfirmedStarting[]> {
    return this.db
      .select({
        appointmentId: appointments.id,
        clinicId: appointments.clinicId,
        petId: appointments.petId,
        petName: pets.name,
        startsAt: appointments.startsAt,
        ownerUserId: owners.userId,
        timezone: clinics.timezone,
      })
      .from(appointments)
      .innerJoin(pets, eq(pets.id, appointments.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(clinics, eq(clinics.id, appointments.clinicId))
      .where(
        and(
          eq(appointments.status, 'confirmed'),
          gte(appointments.startsAt, from),
          lt(appointments.startsAt, to),
        ),
      )
      .orderBy(asc(appointments.startsAt))
  }
}

/** Status helper shared with tests and fakes. */
export function isOpen(status: AppointmentStatus): boolean {
  return status === 'requested' || status === 'confirmed'
}
