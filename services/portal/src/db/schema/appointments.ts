import { index, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { pets } from './pets.js';
import { users } from './users.js';
import { APPOINTMENT_STATUSES, URGENCIES } from '../../domain/vocabulary.js';

export const appointmentStatus = pgEnum('appointment_status', APPOINTMENT_STATUSES);
export const appointmentUrgency = pgEnum('appointment_urgency', URGENCIES);
export type { AppointmentStatus, Urgency as AppointmentUrgency } from '../../domain/vocabulary.js';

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
    urgency: appointmentUrgency('urgency'),
    triageNote: text('triage_note'),
    cancelledByUserId: uuid('cancelled_by_user_id').references(() => users.id),
    cancelReason: text('cancel_reason'),
    ...timestamps,
  },
  (table) => [
    index('appointments_clinic_starts_idx').on(table.clinicId, table.startsAt),
    index('appointments_vet_starts_idx').on(table.vetUserId, table.startsAt),
    index('appointments_pet_idx').on(table.petId),
  ],
);

export type Appointment = typeof appointments.$inferSelect;
export type NewAppointment = typeof appointments.$inferInsert;
