import { Type } from '@sinclair/typebox';
import { AppointmentStatusSchema } from './appointments.schema.js';
import { DateOnly, DateTimeOut, Id, Nullable } from './common.schema.js';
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
