import { Type } from '@sinclair/typebox';
import { AdminClinicId, DateTime, DateTimeOut, Id, Nullable, StringEnum } from '../../common/schema.js';
import { RecordResponse } from '../records/records.schema.js';
import { APPOINTMENT_STATUSES } from '../../common/vocabulary.js';
import { UrgencySchema } from '../../common/triage.js';

export const AppointmentStatusSchema = StringEnum(APPOINTMENT_STATUSES, { title: 'AppointmentStatus' });

export { UrgencySchema };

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
  { title: 'Appointment' },
);

export const AppointmentListResponse = Type.Array(AppointmentResponse);

export const CreateAppointmentBody = Type.Object(
  {
    petId: Id,
    vetUserId: Id,
    startsAt: DateTime,
    durationMinutes: Type.Integer({ description: 'One of the appointmentDurations of GET /api/v1/meta' }),
    reason: Type.String({ minLength: 1, maxLength: 500 }),
  },
  { title: 'CreateAppointmentBody' },
);

export const RescheduleAppointmentBody = Type.Object(
  { startsAt: DateTime, vetUserId: Type.Optional(Id) },
  { title: 'RescheduleAppointmentBody' },
);

export const CancelAppointmentBody = Type.Object(
  {
    reason: Type.Optional(Type.String({ maxLength: 500 })),
  },
  { title: 'CancelAppointmentBody' },
);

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

export const WEIGHT_TRENDS = ['up', 'down', 'stable'] as const;
export const WeightTrendDirection = StringEnum(WEIGHT_TRENDS, { title: 'WeightTrendDirection' });

export const BriefResponse = Type.Object(
  {
    appointment: AppointmentResponse,
    reason: Type.String(),
    triageNote: Nullable(Type.String()),
    urgency: Nullable(UrgencySchema),
    lastRecords: Type.Array(RecordResponse),
    dueVaccinations: Type.Array(
      Type.Object(
        { recordId: Id, vaccine: Type.String(), nextDueAt: Type.String(), overdue: Type.Boolean() },
        { title: 'DueVaccination' },
      ),
    ),
    lastWeight: Nullable(
      Type.Object(
        {
          kg: Type.Number(),
          occurredAt: DateTimeOut,
          trend: Nullable(WeightTrendDirection),
          deltaKg: Nullable(Type.Number()),
        },
        { title: 'LastWeight' },
      ),
    ),
  },
  { title: 'AppointmentBrief' },
);

export const SynopsisResponse = Type.Object({ lines: Type.Array(Type.String()) }, { title: 'Synopsis' });

export const HomeCareDraftResponse = Type.Object({ text: Type.String() }, { title: 'HomeCareDraft' });

export const PrepResponse = Type.Object({ lines: Type.Array(Type.String()) }, { title: 'VisitPrep' });
