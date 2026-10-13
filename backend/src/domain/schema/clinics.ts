import { boolean, jsonb, pgTable, text } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]

/** Per weekday: open/close as `HH:mm` in the clinic's time zone, or null when closed. */
export type OpeningHours = Record<Weekday, { open: string; close: string } | null>

// Clinics are the tenant (section 1). Every row below a clinic carries clinic_id.
export const clinics = pgTable('clinics', {
  id: idColumn(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  timezone: text('timezone').notNull(), // IANA
  openingHours: jsonb('opening_hours').$type<OpeningHours>().notNull(),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
})

export type Clinic = typeof clinics.$inferSelect
export type NewClinic = typeof clinics.$inferInsert
