import { boolean, pgTable, text } from 'drizzle-orm/pg-core';

export const medications = pgTable('medications', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  holder: text('holder').notNull(),
  activeSubstances: text('active_substances').array().notNull(),
  targetSpecies: text('target_species').array().notNull(),
  category: text('category'),
  form: text('form'),
  therapeuticGroup: text('therapeutic_group'),
  controlled: boolean('controlled').notNull(),
  spcUrl: text('spc_url'),
  searchText: text('search_text').notNull(),
});

export type Medication = typeof medications.$inferSelect;
export type NewMedication = typeof medications.$inferInsert;
