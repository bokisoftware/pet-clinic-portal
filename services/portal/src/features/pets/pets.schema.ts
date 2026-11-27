import type { MultipartFile } from '@fastify/multipart';
import { Type } from '@sinclair/typebox';
import { AdminClinicId, DateOnly, DateTimeOut, Id, Nullable, StringEnum } from '../../common/schema.js';
import { PET_SEXES, PET_SPECIES } from '../../common/vocabulary.js';

export const SpeciesSchema = StringEnum(PET_SPECIES, {
  title: 'PetSpecies',
});
export const SexSchema = StringEnum(PET_SEXES, { title: 'PetSex' });

export const PetResponse = Type.Object(
  {
    id: Id,
    ownerId: Id,
    clinicId: Id,
    name: Type.String(),
    species: SpeciesSchema,
    breed: Nullable(Type.String()),
    sex: SexSchema,
    birthDate: Nullable(DateOnly),
    neutered: Type.Boolean(),
    microchip: Nullable(Type.String()),
    archivedAt: Nullable(DateTimeOut),
    photoUpdatedAt: Nullable(DateTimeOut),
    createdAt: DateTimeOut,
  },
  { title: 'Pet' },
);

export const PetListResponse = Type.Array(PetResponse);

const PetFields = {
  name: Type.String({ minLength: 1, maxLength: 80 }),
  species: SpeciesSchema,
  breed: Type.Optional(Nullable(Type.String({ maxLength: 80 }))),
  sex: SexSchema,
  birthDate: Type.Optional(Nullable(DateOnly)),
  neutered: Type.Optional(Type.Boolean()),
  microchip: Type.Optional(Nullable(Type.String({ maxLength: 40 }))),
};

export const CreatePetBody = Type.Object(PetFields, { title: 'CreatePetBody' });

export const CreatePatientBody = Type.Object({ ownerId: Id, ...PetFields }, { title: 'CreatePatientBody' });

export const UpdatePetBody = Type.Object(
  { name: Type.Optional(PetFields.name) },
  { title: 'UpdatePetBody', additionalProperties: false },
);

export const UpdatePatientBody = Type.Partial(Type.Object(PetFields), { title: 'UpdatePatientBody' });

export const PhotoUploadBody = Type.Object(
  { file: Type.Unsafe<MultipartFile>({ isFile: true }) },
  { title: 'FileUpload' },
);

export const PhotoResponse = {
  content: { 'image/*': { schema: Type.Unsafe<Buffer>({ type: 'string', format: 'binary' }) } },
};

export const ArchivePetResponse = Type.Object(
  { pet: PetResponse, cancelledAppointments: Type.Integer() },
  { title: 'ArchivePetResult' },
);

export const PatientResponse = Type.Object(
  {
    pet: PetResponse,
    owner: Type.Object(
      {
        id: Id,
        displayName: Type.String(),
        email: Type.String(),
        phone: Type.String(),
        portalActive: Type.Boolean(),
      },
      { title: 'PatientOwner' },
    ),
  },
  { title: 'Patient' },
);

export const PatientListResponse = Type.Array(PatientResponse);

export const PatientsQuery = Type.Object({
  clinicId: AdminClinicId,
  includeArchived: Type.Optional(Type.Boolean({ default: false })),
});

export const PatientQuery = Type.Object({
  clinicId: AdminClinicId,
});
