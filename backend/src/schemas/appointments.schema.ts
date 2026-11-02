import { Type } from '@sinclair/typebox';
import { AdminClinicId, DateTime, DateTimeOut, Id, Nullable } from './common.schema.js';
import { RecordResponse } from './records.schema.js';

export const AppointmentStatusSchema = Type.Union([
  Type.Literal('requested'),
  Type.Literal('confirmed'),
  Type.Literal('completed'),
  Type.Literal('cancelled'),
  Type.Literal('no_show'),
]);

export const UrgencySchema = Type.Union([
  Type.Literal('routine'),
  Type.Literal('soon'),
  Type.Literal('urgent'),
]);

export const AppointmentResponse = Type.Object(
  {
    id: Id,
    petId: Id,
    clinicId: Id,
    vetUserId: Id,
    startsAt: DateTimeOut,
    endsAt: DateTimeOut,
    status: AppointmentStatusSchema,
    reason: Type.String(),
    urgency: Nullable(UrgencySchema),
    triageNote: Nullable(Type.String()),
    cancelledByUserId: Nullable(Id),
    cancelReason: Nullable(Type.String()),
    createdAt: DateTimeOut,
    petName: Type.String(),
    petSpecies: Type.String(),
    ownerId: Id,
    ownerDisplayName: Type.String(),
    vetDisplayName: Type.String(),
  },
  { $id: 'Appointment' },
);

export const AppointmentListResponse = Type.Array(AppointmentResponse);

export const CreateAppointmentBody = Type.Object({
  petId: Id,
  vetUserId: Id,
  startsAt: DateTime,
  durationMinutes: Type.Integer(),
  reason: Type.String({ minLength: 1, maxLength: 500 }),
});

export const CancelAppointmentBody = Type.Object({
  reason: Type.Optional(Type.String({ maxLength: 500 })),
});

export const AppointmentsQuery = Type.Object({
  clinicId: AdminClinicId,
  mine: Type.Optional(Type.Boolean()),
  petId: Type.Optional(Id),
  status: Type.Optional(AppointmentStatusSchema),
  from: Type.Optional(DateTime),
  to: Type.Optional(DateTime),
});

export const AppointmentQuery = Type.Object({
  clinicId: AdminClinicId,
});

export const BriefResponse = Type.Object({
  appointment: AppointmentResponse,
  reason: Type.String(),
  triageNote: Nullable(Type.String()),
  urgency: Nullable(UrgencySchema),
  lastRecords: Type.Array(RecordResponse),
  dueVaccinations: Type.Array(
    Type.Object({ recordId: Id, vaccine: Type.String(), nextDueAt: Type.String(), overdue: Type.Boolean() }),
  ),
  lastWeight: Nullable(
    Type.Object({
      kg: Type.Number(),
      occurredAt: DateTimeOut,
      trend: Nullable(Type.Union([Type.Literal('up'), Type.Literal('down'), Type.Literal('stable')])),
      deltaKg: Nullable(Type.Number()),
    }),
  ),
});

export const SynopsisResponse = Type.Object({ lines: Type.Array(Type.String()) });

export const HomeCareDraftResponse = Type.Object({ text: Type.String() });

export const PrepResponse = Type.Object({ lines: Type.Array(Type.String()) });
