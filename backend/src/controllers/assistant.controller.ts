import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireRole } from '../common/auth.js'
import { AskBody, AskResponse } from '../schemas/assistant.schema.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import type { AssistantService } from '../services/assistant.service.js'

// POST /pets/:id/assistant (owner, own pet) → { answer, citations, suggestedAppointment? } (section 10).

export function assistantController(service: AssistantService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.post(
      '/pets/:id/assistant',
      {
        preHandler: requireRole('owner'),
        schema: {
          tags: ['assistant'],
          summary:
            "Ask the assistant about one of my pets (grounded in its records and the clinic's knowledge)",
          security: [{ bearerAuth: [] }],
          params: IdParams,
          body: AskBody,
          response: { 200: AskResponse, ...errorResponses(400, 401, 403, 404, 429, 502) },
        },
      },
      async (request) => service.ask(request.user, request.params.id, request.body.question),
    )
  }
}
