import '../../common/ai/features.js';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import { BriefingQuery, BriefingResponse } from './briefing.schema.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import type { BriefingService } from './briefing.service.js';

export function briefingController(service: BriefingService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/clinics/:id/briefing',
      {
        preHandler: requireRole('admin'),
        config: { ai: 'briefing' },
        schema: {
          operationId: 'getClinicBriefing',
          tags: ['admin'],
          summary:
            "A weekly briefing for one clinic written by the local model from billing, insights and the api's own numbers; every point cites its facts",
          ...secured,
          params: IdParams,
          querystring: BriefingQuery,
          response: { 200: BriefingResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.forClinic(request.user, request.params.id, request.query.refresh ?? false),
    );
  };
}
