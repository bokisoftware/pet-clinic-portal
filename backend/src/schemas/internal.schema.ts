import { Type } from '@sinclair/typebox';
import { AppointmentStatusSchema } from './appointments.schema.js';
import { RoleSchema } from './auth.schema.js';
import { DateOnly, DateTimeOut, Id, Nullable } from './common.schema.js';
import { SpeciesSchema } from './pets.schema.js';
import { RecordDataSchema, RecordKindSchema } from './records.schema.js';

export const ReportDataResponse = Type.Object(
  {
    appointment: Type.Object({
      id: Id,
      startsAt: DateTimeOut,
      endsAt: DateTimeOut,
      status: AppointmentStatusSchema,
      reason: Type.String(),
      triageNote: Nullable(Type.String()),
    }),
    clinic: Type.Object({ id: Id, name: Type.String(), address: Type.String(), timezone: Type.String() }),
    pet: Type.Object({
      id: Id,
      name: Type.String(),
      species: Type.String(),
      breed: Nullable(Type.String()),
      sex: Type.String(),
      birthDate: Nullable(DateOnly),
      microchip: Nullable(Type.String()),
    }),
    owner: Type.Object({
      id: Id,
      userId: Id,
      displayName: Type.String(),
      email: Type.String(),
      phone: Type.String(),
    }),
    vet: Type.Object({ id: Id, displayName: Type.String() }),
    records: Type.Array(
      Type.Object({
        kind: RecordKindSchema,
        occurredAt: DateTimeOut,
        data: RecordDataSchema,
        summary: Nullable(Type.String()),
      }),
    ),
  },
  { $id: 'ReportData' },
);

export const AudienceFilterSchema = Type.Object(
  {
    species: Type.Optional(Type.Array(SpeciesSchema, { maxItems: 6, uniqueItems: true })),
    vaccinationDue: Type.Optional(Type.Boolean()),
    noVisitForMonths: Type.Optional(Type.Integer({ minimum: 1, maximum: 120 })),
    upcomingAppointment: Type.Optional(Type.Boolean()),
  },
  { additionalProperties: false, $id: 'CampaignAudienceFilter' },
);

export const CampaignAudienceBody = Type.Object(
  { clinicId: Id, filter: AudienceFilterSchema },
  { additionalProperties: false },
);

export const CampaignAudienceResponse = Type.Object(
  {
    clinicName: Type.String(),
    recipients: Type.Array(
      Type.Object({ userId: Id, ownerId: Id, email: Type.String(), displayName: Type.String() }),
    ),
  },
  { $id: 'CampaignAudience' },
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
  { $id: 'UserContact' },
);
