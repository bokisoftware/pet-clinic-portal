import { pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'
import { users } from './users.js'

// Profile data for `owner` users. clinic_id copies the user's (section 6).
export const owners = pgTable('owners', {
  id: idColumn(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id),
  clinicId: uuid('clinic_id')
    .notNull()
    .references(() => clinics.id),
  phone: text('phone').notNull(),
  ...timestamps,
})

export type Owner = typeof owners.$inferSelect
export type NewOwner = typeof owners.$inferInsert
