import { boolean, index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { pets } from './pets.js';
import { users } from './users.js';
import { RECORD_KINDS, type RecordKind } from '../../common/vocabulary.js';
import { RECORD_DATA_SCHEMAS, type RecordData, type RecordDataByKind } from '../../common/record-data.js';

export const recordKind = pgEnum('record_kind', RECORD_KINDS);
export type { AllergySeverity, ImagingModality, LabFlag, RecordKind } from '../../common/vocabulary.js';

export type { RecordData, RecordDataByKind, VisitMedication } from '../../common/record-data.js';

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
    summary: text('summary'),
    byOwner: boolean('by_owner').notNull().default(false),
    ...timestamps,
  },
  (table) => [
    index('records_pet_occurred_idx').on(table.petId, table.occurredAt),
    index('records_clinic_idx').on(table.clinicId),
  ],
);

export type StoredRecord = typeof records.$inferSelect;

export type RecordRow = {
  [K in RecordKind]: Omit<StoredRecord, 'kind' | 'data'> & { kind: K; data: RecordDataByKind[K] };
}[RecordKind];
export type NewRecord = typeof records.$inferInsert;

function matchesKind(row: StoredRecord): row is RecordRow {
  const required: readonly string[] = RECORD_DATA_SCHEMAS[row.kind].required ?? [];
  return required.every((key) => key in row.data);
}

export function recordRow(row: StoredRecord): RecordRow {
  if (matchesKind(row)) return row;
  throw new Error(`record ${row.id} holds data that does not fit a ${row.kind} record`);
}
