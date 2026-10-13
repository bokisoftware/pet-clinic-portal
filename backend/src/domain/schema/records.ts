import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'
import { pets } from './pets.js'
import { users } from './users.js'

export const recordKind = pgEnum('record_kind', ['weight', 'vaccination', 'medication', 'visit', 'note'])
export type RecordKind = (typeof recordKind.enumValues)[number]

// `data` shape per kind (section 7); validated by TypeBox in the service, mirrored here as plain types.
export type WeightData = { kg: number }
export type VaccinationData = { vaccine: string; nextDueAt?: string }
export type MedicationData = { name: string; dosage: string; durationDays?: number }
export type VisitMedication = { name: string; dosage: string; durationDays: number }
export type VisitData = { diagnosis: string; medications: VisitMedication[]; followUpAt?: string }
export type NoteData = { text: string }
export type RecordData = WeightData | VaccinationData | MedicationData | VisitData | NoteData

export const records = pgTable(
  'records',
  {
    id: idColumn(),
    petId: uuid('pet_id')
      .notNull()
      .references(() => pets.id),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    authorUserId: uuid('author_user_id')
      .notNull()
      .references(() => users.id),
    kind: recordKind('kind').notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    data: jsonb('data').$type<RecordData>().notNull(),
    summary: text('summary'), // owner-facing plain language, AI-generated for `visit`
    ...timestamps,
  },
  (t) => [
    index('records_pet_occurred_idx').on(t.petId, t.occurredAt),
    index('records_clinic_idx').on(t.clinicId),
  ],
)

export type RecordRow = typeof records.$inferSelect
export type NewRecord = typeof records.$inferInsert
