import {
  addDays,
  addDaysIso,
  addMinutes,
  toZonedParts,
  zonedDateIso,
  zonedTimeToUtc,
} from '../../../common/time.js'
import type { NewAppointment } from '../../schema/appointments.js'
import type { OpeningHours } from '../../schema/clinics.js'
import { must, type Manifest } from '../manifest.js'
import { clinicRows } from './clinics.js'

// Section 16.4 appointments. Times are clinic-local and snapped to opening hours:
// "next business day 10:00" = the next day the clinic is open, at 10:00 in the clinic's zone.

type ClinicInfo = { id: string; timezone: string; openingHours: OpeningHours }

function clinicsByKey(m: Manifest): Record<string, ClinicInfo> {
  const rows = clinicRows(m)
  const out: Record<string, ClinicInfo> = {}
  for (const [key, c] of Object.entries(m.clinics)) {
    const row = rows.find((r) => r.id === c.id)
    if (!row) throw new Error(`seed: clinic row for ${key} missing`)
    out[key] = { id: c.id, timezone: row.timezone, openingHours: row.openingHours }
  }
  return out
}

function isOpenOn(clinic: ClinicInfo, dateIso: string): boolean {
  const noon = zonedTimeToUtc(dateIso, '12:00', clinic.timezone)
  return clinic.openingHours[toZonedParts(noon, clinic.timezone).weekday] !== null
}

/** The n-th business day after `now` (n ≥ 1) at `time` local. */
export function businessDayAt(clinic: ClinicInfo, now: Date, n: number, time: string): Date {
  let date = zonedDateIso(now, clinic.timezone)
  let remaining = n
  while (remaining > 0) {
    date = addDaysIso(date, 1)
    if (isOpenOn(clinic, date)) remaining--
  }
  return zonedTimeToUtc(date, time, clinic.timezone)
}

/** `days` days from now (negative = past) at `time` local. */
export function dayOffsetAt(clinic: ClinicInfo, now: Date, days: number, time: string): Date {
  return zonedTimeToUtc(zonedDateIso(addDays(now, days), clinic.timezone), time, clinic.timezone)
}

export function appointmentRows(m: Manifest, now: Date): NewAppointment[] {
  const id = (key: string) => must(m.appointments, key, 'appointments')
  const pet = (key: string) => must(m.pets, key, 'pets').id
  const user = (key: string) => must(m.users, key, 'users').id
  const clinics = clinicsByKey(m)
  const north = must(clinics, 'northPaws', 'clinics')
  const south = must(clinics, 'southTails', 'clinics')

  const slot = (startsAt: Date, minutes: number) => ({ startsAt, endsAt: addMinutes(startsAt, minutes) })

  return [
    {
      id: id('maxFollowUpRequested'),
      petId: pet('max'),
      clinicId: north.id,
      vetUserId: user('anaNovak'),
      ...slot(businessDayAt(north, now, 1, '10:00'), 30),
      status: 'requested',
      reason: 'Follow-up on ear infection',
      urgency: 'soon',
      triageNote: 'Recent otitis; check healing and ear canal.',
    },
    {
      id: id('lunaCheckupConfirmed'),
      petId: pet('luna'),
      clinicId: north.id,
      vetUserId: user('benCarter'),
      ...slot(businessDayAt(north, now, 3, '11:30'), 30),
      status: 'confirmed',
      reason: 'Annual check-up',
      urgency: 'routine',
      triageNote: 'Routine wellness visit.',
    },
    {
      id: id('maxEarCompleted'),
      petId: pet('max'),
      clinicId: north.id,
      vetUserId: user('anaNovak'),
      ...slot(dayOffsetAt(north, now, -14, '10:00'), 30),
      status: 'completed',
      reason: 'Ear scratching',
    },
    {
      id: id('lunaNailTrimCancelled'),
      petId: pet('luna'),
      clinicId: north.id,
      vetUserId: user('anaNovak'),
      ...slot(dayOffsetAt(north, now, -5, '09:00'), 15),
      status: 'cancelled',
      reason: 'Nail trim',
      cancelledByUserId: user('samRiversNorth'),
      cancelReason: 'Travelling',
    },
    {
      id: id('maxDentalNoShow'),
      petId: pet('max'),
      clinicId: north.id,
      vetUserId: user('benCarter'),
      ...slot(dayOffsetAt(north, now, -21, '14:00'), 30),
      status: 'no_show',
      reason: 'Dental check',
    },
    {
      id: id('rockyRabiesRequested'),
      petId: pet('rocky'),
      clinicId: south.id,
      vetUserId: user('weiChen'),
      ...slot(businessDayAt(south, now, 1, '09:30'), 15),
      status: 'requested',
      reason: 'Rabies booster',
      urgency: 'routine',
      triageNote: 'Booster due; routine.',
    },
    {
      id: id('biscuitDentalConfirmed'),
      petId: pet('biscuit'),
      clinicId: south.id,
      vetUserId: user('luciaRomero'),
      ...slot(businessDayAt(south, now, 2, '14:00'), 60),
      status: 'confirmed',
      reason: 'Dental check',
      urgency: 'routine',
      triageNote: 'Rabbit dental exam.',
    },
    {
      id: id('rockyLimpingCompleted'),
      petId: pet('rocky'),
      clinicId: south.id,
      vetUserId: user('weiChen'),
      ...slot(dayOffsetAt(south, now, -40, '11:00'), 30),
      status: 'completed',
      reason: 'Limping',
    },
  ]
}
