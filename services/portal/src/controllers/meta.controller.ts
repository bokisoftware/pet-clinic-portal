import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { ALLOWED_DURATIONS, DEFAULT_DURATION_MINUTES } from '../common/booking.js';
import { MetaResponse } from '../schemas/meta.schema.js';
import { OWNER_RECORD_KINDS } from '../schemas/records.schema.js';

export function metaController(): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        schema: {
          operationId: 'getMeta',
          tags: ['meta'],
          summary:
            'The rules the web app follows: the record kinds an owner may add and the appointment lengths',
          response: { 200: MetaResponse },
        },
      },
      async () => ({
        ownerRecordKinds: [...OWNER_RECORD_KINDS],
        appointmentDurations: [...ALLOWED_DURATIONS],
        defaultAppointmentDuration: DEFAULT_DURATION_MINUTES,
      }),
    );
  };
}
