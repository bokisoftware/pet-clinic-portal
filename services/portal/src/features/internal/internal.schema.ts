import { Type } from '@sinclair/typebox';
import { AppointmentStatusSchema } from '../appointments/appointments.schema.js';
import { RoleSchema } from '../auth/auth.schema.js';
import { DateOnly, DateTimeOut, Id, Nullable } from '../../common/schema.js';
import { SpeciesSchema } from '../pets/pets.schema.js';
import { RecordDataSchema, RecordKindSchema } from '../records/records.schema.js';

export const ReportDataResponse = Type.Object(
  {
    appointment: Type.Object(
      {
        id: Id,
        startsAt: DateTimeOut,
        endsAt: DateTimeOut,
        status: AppointmentStatusSchema,
        reason: Type.String(),
        triageNote: Nullable(Type.String()),
      },
      { title: 'ReportAppointment' },
    ),
    clinic: Type.Object(
      { id: Id, name: Type.String(), address: Type.String(), timezone: Type.String() },
      { title: 'ReportClinic' },
    ),
    pet: Type.Object(
      {
        id: Id,
        name: Type.String(),
        species: Type.String(),
        breed: Nullable(Type.String()),
        sex: Type.String(),
        birthDate: Nullable(DateOnly),
        microchip: Nullable(Type.String()),
      },
      { title: 'ReportPet' },
    ),
    owner: Type.Object(
      {
        id: Id,
        userId: Id,
        displayName: Type.String(),
        email: Type.String(),
        phone: Type.String(),
      },
      { title: 'ReportOwner' },
    ),
    vet: Type.Object({ id: Id, displayName: Type.String() }, { title: 'ReportVet' }),
    records: Type.Array(
      Type.Object(
        {
          kind: RecordKindSchema,
          occurredAt: DateTimeOut,
          data: RecordDataSchema,
          summary: Nullable(Type.String()),
        },
        { title: 'ReportRecord' },
      ),
    ),
  },
  { title: 'ReportData' },
);

export const AudienceFilterSchema = Type.Object(
  {
    species: Type.Optional(Type.Array(SpeciesSchema, { maxItems: 6, uniqueItems: true })),
    vaccinationDue: Type.Optional(Type.Boolean()),
    noVisitForMonths: Type.Optional(Type.Integer({ minimum: 1, maximum: 120 })),
    upcomingAppointment: Type.Optional(Type.Boolean()),
    ownerUserIds: Type.Optional(Type.Array(Id, { maxItems: 500, uniqueItems: true })),
  },
  { additionalProperties: false, title: 'CampaignAudienceFilter' },
);

export const CampaignAudienceBody = Type.Object(
  { clinicId: Id, filter: AudienceFilterSchema },
  { additionalProperties: false, title: 'SelectCampaignAudienceBody' },
);

export const CampaignAudienceResponse = Type.Object(
  {
    clinicName: Type.String(),
    recipients: Type.Array(
      Type.Object(
        { userId: Id, ownerId: Id, email: Type.String(), displayName: Type.String() },
        { title: 'CampaignRecipient' },
      ),
    ),
  },
  { title: 'CampaignAudience' },
);

export const UserContactResponse = Type.Object(
  {
    userId: Id,
    email: Type.String(),
    displayName: Type.String(),
    role: RoleSchema,
    clinicId: Nullable(Id),
    clinicName: Nullable(Type.String()),
    isManager: Type.Boolean(),
    isActive: Type.Boolean(),
  },
  { title: 'UserContact' },
);
