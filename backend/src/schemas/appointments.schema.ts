import { Type } from '@sinclair/typebox'
import { DateTime, DateTimeOut, Id, Nullable } from './common.schema.js'

export const AppointmentStatusSchema = Type.Union([
  Type.Literal('requested'),
  Type.Literal('confirmed'),
  Type.Literal('completed'),
  Type.Literal('cancelled'),
  Type.Literal('no_show'),
])

export const UrgencySchema = Type.Union([
  Type.Literal('routine'),
  Type.Literal('soon'),
  Type.Literal('urgent'),
])

export const AppointmentResponse = Type.Object(
  {
    id: Id,
    petId: Id,
    clinicId: Id, // response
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
)

export const AppointmentListResponse = Type.Array(AppointmentResponse)

export const CreateAppointmentBody = Type.Object({
  petId: Id,
  vetUserId: Id,
  startsAt: DateTime,
  durationMinutes: Type.Integer(),
  reason: Type.String({ minLength: 1, maxLength: 500 }),
})

export const CancelAppointmentBody = Type.Object({
  reason: Type.Optional(Type.String({ maxLength: 500 })),
})

export const AppointmentsListQuery = Type.Object({
  clinicId: Type.Optional(Id), // admin-only
  mine: Type.Optional(Type.Boolean()),
  status: Type.Optional(AppointmentStatusSchema),
  from: Type.Optional(DateTime),
  to: Type.Optional(DateTime),
})

export const AppointmentQuery = Type.Object({
  clinicId: Type.Optional(Id), // admin-only
})
