import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'
import { pets } from './pets.js'
import { users } from './users.js'

export const recordKind = pgEnum('record_kind', ['weight', 'vaccination', 'medication', 'visit', 'note'])
export type RecordKind = (typeof recordKind.enumValues)[number]

// `data` shape per kind is validated by TypeBox in the service (section 7).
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
    data: jsonb('data').$type<Record<string, unknown>>().notNull(),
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
