import '../../common/ai/features.js';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import { CampaignDraftBody, CampaignDraftResponse } from './campaigns.schema.js';
import { errorResponses, secured } from '../../common/schema.js';
import type { CampaignsService } from './campaigns.service.js';

export function campaignsController(service: CampaignsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.post(
      '/draft',
      {
        preHandler: requireRole('admin', 'vet'),
        config: { ai: 'campaign_drafts' },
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
