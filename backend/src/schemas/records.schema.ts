import { Type, type Static } from '@sinclair/typebox'
import { DateOnly, DateTime, DateTimeOut, Id, Nullable } from './common.schema.js'

// Record kinds and the shape of `data` per kind (section 7). The service validates `data` with these.

export const RecordKindSchema = Type.Union([
  Type.Literal('weight'),
  Type.Literal('vaccination'),
  Type.Literal('medication'),
  Type.Literal('visit'),
  Type.Literal('note'),
])
export type RecordKind = Static<typeof RecordKindSchema>

export const WeightData = Type.Object(
  { kg: Type.Number({ exclusiveMinimum: 0, maximum: 500 }) },
  { $id: 'WeightData' },
)

export const VaccinationData = Type.Object(
  {
    vaccine: Type.String({ minLength: 1, maxLength: 120 }),
    nextDueAt: Type.Optional(DateOnly),
  },
  { $id: 'VaccinationData' },
)

export const MedicationData = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 120 }),
    dosage: Type.String({ minLength: 1, maxLength: 200 }),
    durationDays: Type.Optional(Type.Integer({ minimum: 1, maximum: 3650 })),
  },
  { $id: 'MedicationData' },
)

export const VisitMedication = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 120 }),
  dosage: Type.String({ minLength: 1, maxLength: 200 }),
  durationDays: Type.Integer({ minimum: 1, maximum: 3650 }),
})

export const VisitData = Type.Object(
  {
    diagnosis: Type.String({ minLength: 1, maxLength: 500 }),
    medications: Type.Array(VisitMedication, { maxItems: 20 }),
    followUpAt: Type.Optional(DateOnly),
  },
  { $id: 'VisitData' },
)

export const NoteData = Type.Object(
  { text: Type.String({ minLength: 1, maxLength: 2000 }) },
  { $id: 'NoteData' },
)

export type WeightDataT = Static<typeof WeightData>
export type VaccinationDataT = Static<typeof VaccinationData>
export type MedicationDataT = Static<typeof MedicationData>
export type VisitDataT = Static<typeof VisitData>
export type NoteDataT = Static<typeof NoteData>

/** The schema that `data` must satisfy for each kind. */
export const RECORD_DATA_SCHEMAS = {
  weight: WeightData,
  vaccination: VaccinationData,
  medication: MedicationData,
  visit: VisitData,
  note: NoteData,
} as const

export const RecordDataSchema = Type.Union([WeightData, VaccinationData, MedicationData, VisitData, NoteData])

export const CreateRecordBody = Type.Object({
  kind: RecordKindSchema,
  occurredAt: DateTime,
  data: RecordDataSchema,
})

export const RecordResponse = Type.Object(
  {
    id: Id,
    petId: Id,
    clinicId: Id, // response
    authorUserId: Id,
    kind: RecordKindSchema,
    occurredAt: DateTimeOut,
    data: RecordDataSchema,
    summary: Nullable(Type.String()),
    createdAt: DateTimeOut,
  },
  { $id: 'Record' },
)

export const RecordListResponse = Type.Array(RecordResponse)

export const RecordsQuery = Type.Object({
  clinicId: Type.Optional(Id), // admin-only
})

export const StructureNotesBody = Type.Object({ rawNotes: Type.String({ minLength: 1, maxLength: 10_000 }) })
