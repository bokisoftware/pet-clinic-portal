import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireAuth } from '../../common/auth/auth.js';
import { errorResponses, secured } from '../../common/schema.js';
import { AiSettingsResponse, UpdateAiSettingsBody } from './ai-settings.schema.js';
import type { AiSettingsService } from './ai-settings.service.js';

export function aiSettingsController(service: AiSettingsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'getAiSettings',
          tags: ['ai'],
          summary:
            'The AI features of my portal and whether each is on: per clinic for vets, per account for pet owners and admins',
          ...secured,
          response: { 200: AiSettingsResponse, ...errorResponses(401) },
        },
      },
      async (request) => service.view(request.user),
    );

    app.put(
      '',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'updateAiSettings',
          tags: ['ai'],
          summary:
            'Switch AI features off or on; a vet must be a clinic manager and changes them for the whole clinic',
          ...secured,
          body: UpdateAiSettingsBody,
          response: { 200: AiSettingsResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => service.save(request.user, request.body.off),
    );
  };
}
