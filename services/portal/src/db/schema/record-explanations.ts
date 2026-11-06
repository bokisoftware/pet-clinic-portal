import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { records } from './records.js';

export const recordExplanations = pgTable('record_explanations', {
  recordId: uuid('record_id')
    .primaryKey()
    .references(() => records.id),
  text: text('text').notNull(),
  model: text('model').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type RecordExplanationRow = typeof recordExplanations.$inferSelect;
export type NewRecordExplanation = typeof recordExplanations.$inferInsert;
