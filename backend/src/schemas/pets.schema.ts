import type { MultipartFile } from '@fastify/multipart'
import { Type } from '@sinclair/typebox'
import { DateOnly, DateTimeOut, Id, Nullable } from './common.schema.js'

export const SpeciesSchema = Type.Union([
  Type.Literal('dog'),
  Type.Literal('cat'),
  Type.Literal('rabbit'),
  Type.Literal('bird'),
  Type.Literal('reptile'),
  Type.Literal('other'),
])
export const SexSchema = Type.Union([Type.Literal('male'), Type.Literal('female'), Type.Literal('unknown')])

export const PetResponse = Type.Object(
  {
    id: Id,
    ownerId: Id,
    clinicId: Id, // response
    name: Type.String(),
    species: SpeciesSchema,
    breed: Nullable(Type.String()),
    sex: SexSchema,
    birthDate: Nullable(DateOnly),
    neutered: Type.Boolean(),
    microchip: Nullable(Type.String()),
    archivedAt: Nullable(DateTimeOut),
    photoUpdatedAt: Nullable(DateTimeOut), // null = no photo; the value doubles as the cache key (ADR 0011)
    createdAt: DateTimeOut,
  },
  { $id: 'Pet' },
)

export const PetListResponse = Type.Array(PetResponse)

export const CreatePetBody = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 80 }),
  species: SpeciesSchema,
  breed: Type.Optional(Nullable(Type.String({ maxLength: 80 }))),
  sex: SexSchema,
  birthDate: Type.Optional(Nullable(DateOnly)),
  neutered: Type.Optional(Type.Boolean()),
  microchip: Type.Optional(Nullable(Type.String({ maxLength: 40 }))),
})

export const UpdatePetBody = Type.Partial(CreatePetBody)

/** Multipart upload with one `file` part; validated by @fastify/multipart's ajv plugin (`isFile`). */
export const PhotoUploadBody = Type.Object({
  file: Type.Unsafe<MultipartFile>({ isFile: true }),
})

/** The image bytes; declared through `content` so OpenAPI shows a binary body instead of JSON. */
export const PhotoResponse = {
  content: { 'image/*': { schema: Type.Unsafe<Buffer>({ type: 'string', format: 'binary' }) } },
}

export const ArchivePetResponse = Type.Object({ pet: PetResponse, cancelledAppointments: Type.Integer() })

export const PatientResponse = Type.Object(
  {
    pet: PetResponse,
    owner: Type.Object({ id: Id, displayName: Type.String(), email: Type.String(), phone: Type.String() }),
  },
  { $id: 'Patient' },
)

export const PatientListResponse = Type.Array(PatientResponse)

export const PatientsQuery = Type.Object({
  clinicId: Type.Optional(Id), // admin-only
  includeArchived: Type.Optional(Type.Boolean({ default: false })),
})

export const PatientQuery = Type.Object({
  clinicId: Type.Optional(Id), // admin-only
})
