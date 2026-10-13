import { and, eq, gt, inArray, lt } from 'drizzle-orm'
import type { Db } from '../db.js'
import { appointments, type Appointment } from '../schema/appointments.js'
import { inClinic } from './_scoped.js'

// Step 5 ships the parts clinics need (availability, cascades). Step 9 adds booking and the status machine.

export const OPEN_STATUSES = ['requested', 'confirmed'] as const

export interface AppointmentsRepo {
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
}

export class AppointmentsRepository implements AppointmentsRepo {
  constructor(private readonly db: Db) {}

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
}
