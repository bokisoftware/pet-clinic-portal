import { Type } from '@sinclair/typebox';
import { RecordKindSchema } from '../records/records.schema.js';

export const MetaResponse = Type.Object(
  {
    ownerRecordKinds: Type.Array(RecordKindSchema, { description: 'The record kinds a pet owner may add' }),
    appointmentDurations: Type.Array(Type.Integer({ minimum: 1 }), {
      description: 'The appointment lengths in minutes a booking may use',
    }),
    defaultAppointmentDuration: Type.Integer({ minimum: 1 }),
  },
  { title: 'Meta' },
);
