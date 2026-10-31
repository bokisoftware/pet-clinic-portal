import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireRole } from '../common/auth.js'
import {
  AdministratorListResponse,
  AdministratorResponse,
  GrantAdministratorBody,
} from '../schemas/administrators.schema.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import type { AdministratorsService, AdministratorView } from '../services/administrators.service.js'

const admin = { preHandler: requireRole('admin'), security: [{ bearerAuth: [] }] }

function toAdministrator(user: AdministratorView) {
  return { id: user.id, displayName: user.displayName, email: user.email, clinicId: user.clinicId }
}

export function administratorsController(service: AdministratorsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Everyone with admin access: admin accounts and vets who are also administrators',
          security: admin.security,
          response: { 200: AdministratorListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => (await service.list(request.user)).map(toAdministrator),
    )

    app.post(
      '',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Give a vet admin access, by email',
          security: admin.security,
          body: GrantAdministratorBody,
          response: { 201: AdministratorResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request, reply) =>
        reply.status(201).send(toAdministrator(await service.grant(request.user, request.body.email))),
    )

    app.delete(
      '/:id',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Take admin access away from a vet (never the last administrator)',
          security: admin.security,
          params: IdParams,
          response: { 200: AdministratorListResponse, ...errorResponses(401, 403, 404, 409) },
        },
      },
      async (request, reply) => {
        await service.revoke(request.user, request.params.id)
        app.activeUsers.forget(request.params.id)
        return reply.status(200).send((await service.list(request.user)).map(toAdministrator))
      },
    )
  }
}
