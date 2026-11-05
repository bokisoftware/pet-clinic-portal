import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { pets } from './pets.js';
import { users } from './users.js';

export const recordKind = pgEnum('record_kind', [
  'weight',
  'vaccination',
  'medication',
  'visit',
  'note',
  'lab',
  'imaging',
  'procedure',
  'allergy',
]);
export type RecordKind = (typeof recordKind.enumValues)[number];

export type WeightData = { kg: number };
export type VaccinationData = { vaccine: string; nextDueAt?: string };
export type MedicationData = { name: string; dosage: string; durationDays?: number };
export type VisitMedication = { name: string; dosage: string; durationDays?: number };
export type VisitData = { diagnosis: string; medications: VisitMedication[]; followUpAt?: string };
export type NoteData = { text: string };
export type LabFlag = 'low' | 'normal' | 'high';
export type LabData = {
  test: string;
  result: string;
  unit?: string;
  referenceRange?: string;
  flag?: LabFlag;
};
export type ImagingModality = 'xray' | 'ultrasound' | 'ct' | 'mri' | 'other';
export type ImagingData = { modality: ImagingModality; region: string; findings: string };
export type ProcedureData = { procedure: string; notes?: string };
export type AllergySeverity = 'mild' | 'moderate' | 'severe';
export type AllergyData = { substance: string; reaction?: string; severity: AllergySeverity };
export type RecordData =
  | WeightData
  | VaccinationData
  | MedicationData
  | VisitData
  | NoteData
  | LabData
  | ImagingData
  | ProcedureData
  | AllergyData;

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
    ...timestamps,
  },
  (t) => [
    index('records_pet_occurred_idx').on(t.petId, t.occurredAt),
    index('records_clinic_idx').on(t.clinicId),
  ],
);

export type RecordRow = typeof records.$inferSelect;
export type NewRecord = typeof records.$inferInsert;
