import { overlaps } from '../../src/common/booking.js'
import type { AppointmentsRepo } from '../../src/domain/repositories/appointments.repository.js'
import type { Appointment, NewAppointment } from '../../src/domain/schema/appointments.js'
import { baseRow } from './ids.js'

const OPEN = new Set(['requested', 'confirmed'])

export function materializeAppointment(row: NewAppointment): Appointment {
  const base = baseRow()
  return {
    id: row.id ?? base.id,
    petId: row.petId,
    clinicId: row.clinicId,
    vetUserId: row.vetUserId,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    status: row.status ?? 'requested',
    reason: row.reason,
    urgency: row.urgency ?? null,
    triageNote: row.triageNote ?? null,
    cancelledByUserId: row.cancelledByUserId ?? null,
    cancelReason: row.cancelReason ?? null,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  }
}

export class FakeAppointmentsRepository implements AppointmentsRepo {
  rows: Appointment[] = []

  add(row: NewAppointment): Appointment {
    const created = materializeAppointment(row)
    this.rows.push(created)
    return created
  }

  async findOpenForVetBetween(
    clinicId: string,
    vetUserId: string,
    from: Date,
    to: Date,
  ): Promise<Appointment[]> {
    return this.rows
      .filter(
        (a) =>
          a.clinicId === clinicId &&
          a.vetUserId === vetUserId &&
          OPEN.has(a.status) &&
          overlaps(a.startsAt, a.endsAt, from, to),
      )
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
  }

  async cancelOpenInClinic(
    clinicId: string,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.cancelWhere((a) => a.clinicId === clinicId, cancelledByUserId, reason)
  }

  async cancelOpenForVet(
    clinicId: string,
    vetUserId: string,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.cancelWhere(
      (a) => a.clinicId === clinicId && a.vetUserId === vetUserId,
      cancelledByUserId,
      reason,
    )
  }

  async cancelFutureForPet(
    clinicId: string,
    petId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.cancelWhere(
      (a) => a.clinicId === clinicId && a.petId === petId && a.startsAt > after,
      cancelledByUserId,
      reason,
    )
  }

  private cancelWhere(
    pred: (a: Appointment) => boolean,
    cancelledByUserId: string,
    reason: string,
  ): Appointment[] {
    const cancelled: Appointment[] = []
    this.rows = this.rows.map((a) => {
      if (!pred(a) || !OPEN.has(a.status)) return a
      const next: Appointment = { ...a, status: 'cancelled', cancelledByUserId, cancelReason: reason }
      cancelled.push(next)
      return next
    })
    return cancelled
  }
}
