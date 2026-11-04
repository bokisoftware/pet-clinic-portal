import { Type, type Static } from '@sinclair/typebox';
import { AdminClinicId, DateOnly, DateTime, DateTimeOut, Id, Nullable, StringEnum } from './common.schema.js';

export const RECORD_KINDS = [
  'weight',
  'vaccination',
  'medication',
  'visit',
  'note',
  'lab',
  'imaging',
  'procedure',
  'allergy',
] as const;

export const RecordKindSchema = StringEnum(RECORD_KINDS, { title: 'RecordKind' });
export type RecordKind = Static<typeof RecordKindSchema>;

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
    flag: Type.Optional(StringEnum(['low', 'normal', 'high'], { title: 'LabFlag' })),
  },
  { title: 'LabData' },
);

export const ImagingData = Type.Object(
  {
    modality: StringEnum(['xray', 'ultrasound', 'ct', 'mri', 'other'], { title: 'ImagingModality' }),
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
    severity: StringEnum(['mild', 'moderate', 'severe'], { title: 'AllergySeverity' }),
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

export const CreateRecordBody = Type.Object(
  {
    kind: RecordKindSchema,
    occurredAt: DateTime,
    data: RecordDataSchema,
  },
  { title: 'CreateRecordBody' },
);

export const RecordResponse = Type.Object(
  {
    id: Id,
    petId: Id,
    clinicId: Id,
    authorUserId: Id,
    kind: RecordKindSchema,
    occurredAt: DateTimeOut,
    data: RecordDataSchema,
    summary: Nullable(Type.String()),
    explainable: Type.Boolean({
      description: 'Whether GET …/records/{recordId}/explanation answers for this record',
    }),
    createdAt: DateTimeOut,
  },
  { title: 'PetRecord' },
);

export const RecordListResponse = Type.Array(RecordResponse);

export const RecordsQuery = Type.Object({
  clinicId: AdminClinicId,
});

export const NoteFormatSchema = StringEnum(['prose', 'soap'], { title: 'NoteFormat' });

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
