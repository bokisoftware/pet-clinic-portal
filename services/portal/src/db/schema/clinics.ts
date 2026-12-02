import { sql } from 'drizzle-orm';
import { boolean, jsonb, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import type { OpeningHours } from '../../domain/opening-hours.js';

export { WEEKDAYS, type OpeningHours, type Weekday } from '../../domain/opening-hours.js';

export const clinics = pgTable(
  'clinics',
  {
    id: idColumn(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    address: text('address').notNull(),
    timezone: text('timezone').notNull(),
    openingHours: jsonb('opening_hours').$type<OpeningHours>().notNull(),
    isActive: boolean('is_active').notNull().default(true),
    aiOff: jsonb('ai_off').$type<string[]>().notNull().default([]),
    ...timestamps,
  },
  (table) => [uniqueIndex('clinics_name_lower_unique').on(sql`lower(${table.name})`)],
);

export type Clinic = typeof clinics.$inferSelect;
export type NewClinic = typeof clinics.$inferInsert;
