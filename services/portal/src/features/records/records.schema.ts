import { Type, type Static } from '@sinclair/typebox';
import {
  AdminClinicId,
  DateOnly,
  DateTime,
  DateTimeOut,
  Id,
  KindValues,
  KindUnion,
  Nullable,
  StringEnum,
} from '../../common/schema.js';
import type { TSchema } from '@sinclair/typebox';
import {
  ALLERGY_SEVERITIES,
  IMAGING_MODALITIES,
  inOrder,
  LAB_FLAGS,
  NOTE_FORMATS,
  RECORD_KINDS,
  type RecordKind,
} from '../../common/vocabulary.js';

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

export const OWNER_RECORD_KINDS: readonly RecordKind[] = ['weight', 'medication', 'note', 'allergy'];
export const EXPLAINABLE_RECORD_KINDS: readonly RecordKind[] = ['lab', 'imaging', 'visit'];

export function withExplainable<T extends { kind: RecordKind }>(record: T): T & { explainable: boolean } {
  return { ...record, explainable: EXPLAINABLE_RECORD_KINDS.includes(record.kind) };
}

export const WeightData = Type.Object(
  { kg: Type.Number({ exclusiveMinimum: 0, maximum: 500 }) },
  { title: 'WeightData' },
);

export const VaccinationData = Type.Object(
  {
    vaccine: Type.String({ minLength: 1, maxLength: 120 }),
    nextDueAt: Type.Optional(DateOnly),
  },
  { title: 'VaccinationData' },
);

export const MedicationData = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 120 }),
    dosage: Type.String({ minLength: 1, maxLength: 200 }),
    durationDays: Type.Optional(Type.Integer({ minimum: 1, maximum: 3650 })),
  },
  { title: 'MedicationData' },
);

export const VisitMedication = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 120 }),
    dosage: Type.String({ minLength: 1, maxLength: 200 }),
    durationDays: Type.Optional(Type.Integer({ minimum: 1, maximum: 3650 })),
  },
  { title: 'VisitMedication' },
);

export const VisitData = Type.Object(
  {
    diagnosis: Type.String({ minLength: 1, maxLength: 500 }),
    medications: Type.Array(VisitMedication, { maxItems: 20 }),
    followUpAt: Type.Optional(DateOnly),
  },
  { title: 'VisitData' },
);

export const NoteData = Type.Object(
  { text: Type.String({ minLength: 1, maxLength: 2000 }) },
  { title: 'NoteData' },
);

export const LabData = Type.Object(
  {
    test: Type.String({ minLength: 1, maxLength: 120 }),
    result: Type.String({ minLength: 1, maxLength: 200 }),
    unit: Type.Optional(Type.String({ maxLength: 40 })),
    referenceRange: Type.Optional(Type.String({ maxLength: 80 })),
    flag: Type.Optional(StringEnum(LAB_FLAGS, { title: 'LabFlag' })),
  },
  { title: 'LabData' },
);

export const ImagingData = Type.Object(
  {
    modality: StringEnum(IMAGING_MODALITIES, { title: 'ImagingModality' }),
    region: Type.String({ minLength: 1, maxLength: 120 }),
    findings: Type.String({ minLength: 1, maxLength: 2000 }),
  },
  { title: 'ImagingData' },
);

export const ProcedureData = Type.Object(
  {
    procedure: Type.String({ minLength: 1, maxLength: 160 }),
    notes: Type.Optional(Type.String({ maxLength: 2000 })),
  },
  { title: 'ProcedureData' },
);

export const AllergyData = Type.Object(
  {
    substance: Type.String({ minLength: 1, maxLength: 120 }),
    reaction: Type.Optional(Type.String({ maxLength: 200 })),
    severity: StringEnum(ALLERGY_SEVERITIES, { title: 'AllergySeverity' }),
  },
  { title: 'AllergyData' },
);

export type WeightDataT = Static<typeof WeightData>;
export type VaccinationDataT = Static<typeof VaccinationData>;
export type MedicationDataT = Static<typeof MedicationData>;
export type VisitDataT = Static<typeof VisitData>;
export type NoteDataT = Static<typeof NoteData>;

export const RECORD_DATA_SCHEMAS = {
  weight: WeightData,
  vaccination: VaccinationData,
  medication: MedicationData,
  visit: VisitData,
  note: NoteData,
  lab: LabData,
  imaging: ImagingData,
  procedure: ProcedureData,
  allergy: AllergyData,
} as const;

export const RecordDataSchema = Type.Union(
  [
    WeightData,
    VaccinationData,
    MedicationData,
    VisitData,
    NoteData,
    LabData,
    ImagingData,
    ProcedureData,
    AllergyData,
  ],
  { title: 'RecordData' },
);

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
