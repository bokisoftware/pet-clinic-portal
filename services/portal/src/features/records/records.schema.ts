import { Type } from '@sinclair/typebox';
import {
  AdminClinicId,
  DateTime,
  DateTimeOut,
  Id,
  KindValues,
  KindUnion,
  Nullable,
  StringEnum,
} from '../../common/schema.js';
import type { TSchema } from '@sinclair/typebox';
import { inOrder, NOTE_FORMATS, RECORD_KINDS, type RecordKind } from '../../common/vocabulary.js';
import {
  WeightData,
  VaccinationData,
  VisitMedication,
  MedicationData,
  VisitData,
  NoteData,
  LabData,
  ImagingData,
  ProcedureData,
  AllergyData,
  RECORD_DATA_SCHEMAS,
  RecordDataSchema,
} from '../../common/record-data.js';

export type { RecordKind };

const RECORD_KINDS_IN_API_ORDER = inOrder(RECORD_KINDS)([
  'visit',
  'note',
  'vaccination',
  'medication',
  'lab',
  'imaging',
  'procedure',
  'weight',
  'allergy',
]);

export const RecordKindSchema = StringEnum(RECORD_KINDS_IN_API_ORDER, { title: 'RecordKind' });

export const OWNER_RECORD_KINDS: readonly RecordKind[] = ['weight', 'note'];
export const EXPLAINABLE_RECORD_KINDS: readonly RecordKind[] = ['lab', 'imaging', 'visit'];

export function withExplainable<T extends { kind: RecordKind }>(record: T): T & { explainable: boolean } {
  return { ...record, explainable: EXPLAINABLE_RECORD_KINDS.includes(record.kind) };
}

export {
  WeightData,
  VaccinationData,
  VisitMedication,
  MedicationData,
  VisitData,
  NoteData,
  LabData,
  ImagingData,
  ProcedureData,
  AllergyData,
  RECORD_DATA_SCHEMAS,
  RecordDataSchema,
};

function recordBody<const K extends RecordKind, D extends TSchema>(kind: K, title: string, data: D) {
  return Type.Object({ kind: KindValues([kind]), occurredAt: DateTime, data }, { title });
}

export const CreateRecordBody = KindUnion('CreateRecordBody', [
  recordBody('weight', 'WeightRecordBody', WeightData),
  recordBody('vaccination', 'VaccinationRecordBody', VaccinationData),
  recordBody('medication', 'MedicationRecordBody', MedicationData),
  recordBody('visit', 'VisitRecordBody', VisitData),
  recordBody('note', 'NoteRecordBody', NoteData),
  recordBody('lab', 'LabRecordBody', LabData),
  recordBody('imaging', 'ImagingRecordBody', ImagingData),
  recordBody('procedure', 'ProcedureRecordBody', ProcedureData),
  recordBody('allergy', 'AllergyRecordBody', AllergyData),
]);

function petRecord<const K extends RecordKind, D extends TSchema>(kind: K, title: string, data: D) {
  return Type.Object(
    {
      id: Id,
      petId: Id,
      clinicId: Id,
      authorUserId: Id,
      kind: KindValues([kind]),
      occurredAt: DateTimeOut,
      data,
      summary: Nullable(Type.String()),
      byOwner: Type.Boolean({ description: 'Added by the pet owner, not by the clinic' }),
      explainable: Type.Boolean({
        description: 'Whether GET …/records/{recordId}/explanation answers for this record',
      }),
      createdAt: DateTimeOut,
    },
    { title },
  );
}

export const RecordResponse = KindUnion('PetRecord', [
  petRecord('weight', 'WeightRecord', WeightData),
  petRecord('vaccination', 'VaccinationRecord', VaccinationData),
  petRecord('medication', 'MedicationRecord', MedicationData),
  petRecord('visit', 'VisitRecord', VisitData),
  petRecord('note', 'NoteRecord', NoteData),
  petRecord('lab', 'LabRecord', LabData),
  petRecord('imaging', 'ImagingRecord', ImagingData),
  petRecord('procedure', 'ProcedureRecord', ProcedureData),
  petRecord('allergy', 'AllergyRecord', AllergyData),
]);

export const RecordListResponse = Type.Array(RecordResponse);

export const RecordsQuery = Type.Object({
  clinicId: AdminClinicId,
});

export const NoteFormatSchema = StringEnum(NOTE_FORMATS, { title: 'NoteFormat' });

export const RefineNotesBody = Type.Object(
  {
    notes: Type.String({ minLength: 1, maxLength: 10_000 }),
    format: NoteFormatSchema,
  },
  { title: 'RefineNotesBody' },
);

export const RefinedNotesResponse = Type.Object({ refined: Type.String() }, { title: 'RefinedNotes' });

export const StructureNotesBody = Type.Object(
  { rawNotes: Type.String({ minLength: 1, maxLength: 10_000 }) },
  { title: 'StructureNotesBody' },
);

export const RecordExplanationParams = Type.Object({ id: Id, recordId: Id });

export const RecordExplanationResponse = Type.Object({ text: Type.String() }, { title: 'RecordExplanation' });
