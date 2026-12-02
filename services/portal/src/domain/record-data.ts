import { Value } from '@sinclair/typebox/value';
import { Type, type Static } from '@sinclair/typebox';
import { DateOnly, StringEnum } from '../common/schema.js';
import { ALLERGY_SEVERITIES, IMAGING_MODALITIES, LAB_FLAGS, type RecordKind } from './vocabulary.js';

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

export const VisitMedication = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 120 }),
    dosage: Type.String({ minLength: 1, maxLength: 200 }),
    durationDays: Type.Optional(Type.Integer({ minimum: 1, maximum: 3650 })),
  },
  { title: 'VisitMedication' },
);

export const MedicationData = Type.Object(VisitMedication.properties, { title: 'MedicationData' });

export const VisitData = Type.Object(
  {
    diagnosis: Type.String({ minLength: 1, maxLength: 500 }),
    medications: Type.Array(VisitMedication, { maxItems: 20 }),
    followUpAt: Type.Optional(DateOnly),
  },
  { title: 'VisitData' },
);

export const NoteData = Type.Object(
  {
    text: Type.String({ minLength: 1, maxLength: 2000 }),
    shared: Type.Optional(Type.Boolean({ description: 'A clinic note the pet owner may read' })),
  },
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

export type RecordDataByKind = { [K in RecordKind]: Static<(typeof RECORD_DATA_SCHEMAS)[K]> };
export type RecordData = RecordDataByKind[RecordKind];
type ModelRecordByKind = {
  [K in RecordKind]: { kind: K; occurredAt: string; data: RecordDataByKind[K]; summary: string | null };
};
export type ModelRecord<K extends RecordKind = RecordKind> = ModelRecordByKind[K];
export type LooseModelRecord = {
  kind: RecordKind;
  occurredAt: string;
  data: unknown;
  summary: string | null;
};

export function isModelRecord(record: LooseModelRecord): record is ModelRecord {
  return Value.Check(RECORD_DATA_SCHEMAS[record.kind], record.data);
}
export type VisitMedication = Static<typeof VisitMedication>;
