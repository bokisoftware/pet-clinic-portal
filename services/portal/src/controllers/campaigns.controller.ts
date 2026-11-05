import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../common/auth.js';
import { CampaignDraftBody, CampaignDraftResponse } from '../schemas/campaigns.schema.js';
import { errorResponses, secured } from '../schemas/common.schema.js';
import type { CampaignsService } from '../services/campaigns.service.js';

export function campaignsController(service: CampaignsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.post(
      '/draft',
      {
        preHandler: requireRole('admin', 'vet'),
        schema: {
          operationId: 'draftCampaign',
          tags: ['campaigns'],
          summary: 'Draft a campaign with AI from a one-line goal (administrators and clinic managers)',
          ...secured,
          body: CampaignDraftBody,
          response: { 200: CampaignDraftResponse, ...errorResponses(400, 401, 403, 404, 502) },
        },
      },
      async (request) => service.draft(request.user, request.body.clinicId, request.body.goal),
    );
  };
}
