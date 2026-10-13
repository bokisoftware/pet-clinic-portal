import { index, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'
import { pets } from './pets.js'
import { users } from './users.js'

export const appointmentStatus = pgEnum('appointment_status', [
  'requested',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
])
export const appointmentUrgency = pgEnum('appointment_urgency', ['routine', 'soon', 'urgent'])
export type AppointmentStatus = (typeof appointmentStatus.enumValues)[number]
export type AppointmentUrgency = (typeof appointmentUrgency.enumValues)[number]

// clinic_id copies the pet's; the service verifies vet_user_id belongs to the same clinic (section 6).
// The no-overlap exclusion constraint per vet lives in migration SQL (Drizzle cannot express it).
export const appointments = pgTable(
  'appointments',
  {
    id: idColumn(),
    petId: uuid('pet_id')
      .notNull()
      .references(() => pets.id),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    vetUserId: uuid('vet_user_id')
      .notNull()
      .references(() => users.id),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    status: appointmentStatus('status').notNull().default('requested'),
    reason: text('reason').notNull(),
    urgency: appointmentUrgency('urgency'), // from triage
    triageNote: text('triage_note'),
    cancelledByUserId: uuid('cancelled_by_user_id').references(() => users.id),
    cancelReason: text('cancel_reason'),
    ...timestamps,
  },
  (t) => [
    index('appointments_clinic_starts_idx').on(t.clinicId, t.startsAt),
    index('appointments_vet_starts_idx').on(t.vetUserId, t.startsAt),
    index('appointments_pet_idx').on(t.petId),
  ],
)

export type Appointment = typeof appointments.$inferSelect
export type NewAppointment = typeof appointments.$inferInsert
