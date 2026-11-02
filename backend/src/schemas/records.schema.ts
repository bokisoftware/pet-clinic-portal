import { Type, type Static } from '@sinclair/typebox';
import { AdminClinicId, DateOnly, DateTime, DateTimeOut, Id, Nullable } from './common.schema.js';

export const RecordKindSchema = Type.Union([
  Type.Literal('weight'),
  Type.Literal('vaccination'),
  Type.Literal('medication'),
  Type.Literal('visit'),
  Type.Literal('note'),
  Type.Literal('lab'),
  Type.Literal('imaging'),
  Type.Literal('procedure'),
  Type.Literal('allergy'),
]);
export type RecordKind = Static<typeof RecordKindSchema>;

export const WeightData = Type.Object(
  { kg: Type.Number({ exclusiveMinimum: 0, maximum: 500 }) },
  { $id: 'WeightData' },
);

export const VaccinationData = Type.Object(
  {
    vaccine: Type.String({ minLength: 1, maxLength: 120 }),
    nextDueAt: Type.Optional(DateOnly),
  },
  { $id: 'VaccinationData' },
);

export const MedicationData = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 120 }),
    dosage: Type.String({ minLength: 1, maxLength: 200 }),
    durationDays: Type.Optional(Type.Integer({ minimum: 1, maximum: 3650 })),
  },
  { $id: 'MedicationData' },
);

export const VisitMedication = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 120 }),
  dosage: Type.String({ minLength: 1, maxLength: 200 }),
  durationDays: Type.Optional(Type.Integer({ minimum: 1, maximum: 3650 })),
});

export const VisitData = Type.Object(
  {
    diagnosis: Type.String({ minLength: 1, maxLength: 500 }),
    medications: Type.Array(VisitMedication, { maxItems: 20 }),
    followUpAt: Type.Optional(DateOnly),
  },
  { $id: 'VisitData' },
);

export const NoteData = Type.Object(
  { text: Type.String({ minLength: 1, maxLength: 2000 }) },
  { $id: 'NoteData' },
);

export const LabData = Type.Object(
  {
    test: Type.String({ minLength: 1, maxLength: 120 }),
    result: Type.String({ minLength: 1, maxLength: 200 }),
    unit: Type.Optional(Type.String({ maxLength: 40 })),
    referenceRange: Type.Optional(Type.String({ maxLength: 80 })),
    flag: Type.Optional(Type.Union([Type.Literal('low'), Type.Literal('normal'), Type.Literal('high')])),
  },
  { $id: 'LabData' },
);

export const ImagingData = Type.Object(
  {
    modality: Type.Union([
      Type.Literal('xray'),
      Type.Literal('ultrasound'),
      Type.Literal('ct'),
      Type.Literal('mri'),
      Type.Literal('other'),
    ]),
    region: Type.String({ minLength: 1, maxLength: 120 }),
    findings: Type.String({ minLength: 1, maxLength: 2000 }),
  },
  { $id: 'ImagingData' },
);

export const ProcedureData = Type.Object(
  {
    procedure: Type.String({ minLength: 1, maxLength: 160 }),
    notes: Type.Optional(Type.String({ maxLength: 2000 })),
  },
  { $id: 'ProcedureData' },
);

export const AllergyData = Type.Object(
  {
    substance: Type.String({ minLength: 1, maxLength: 120 }),
    reaction: Type.Optional(Type.String({ maxLength: 200 })),
    severity: Type.Union([Type.Literal('mild'), Type.Literal('moderate'), Type.Literal('severe')]),
  },
  { $id: 'AllergyData' },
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

export const RecordDataSchema = Type.Union([
  WeightData,
  VaccinationData,
  MedicationData,
  VisitData,
  NoteData,
  LabData,
  ImagingData,
  ProcedureData,
  AllergyData,
]);

export const CreateRecordBody = Type.Object({
  kind: RecordKindSchema,
  occurredAt: DateTime,
  data: RecordDataSchema,
});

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
    createdAt: DateTimeOut,
  },
  { $id: 'Record' },
);

export const RecordListResponse = Type.Array(RecordResponse);

export const RecordsQuery = Type.Object({
  clinicId: AdminClinicId,
});

export const RefineNotesBody = Type.Object({
  notes: Type.String({ minLength: 1, maxLength: 10_000 }),
  format: Type.Union([Type.Literal('prose'), Type.Literal('soap')]),
});

export const RefinedNotesResponse = Type.Object({ refined: Type.String() });

export const StructureNotesBody = Type.Object({ rawNotes: Type.String({ minLength: 1, maxLength: 10_000 }) });

export const RecordExplanationParams = Type.Object({ id: Id, recordId: Id });

export const RecordExplanationResponse = Type.Object({ text: Type.String() }, { $id: 'RecordExplanation' });
