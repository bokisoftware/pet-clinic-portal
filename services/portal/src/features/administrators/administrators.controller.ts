import type { Static } from '@sinclair/typebox';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import {
  AdministratorListResponse,
  AdministratorResponse,
  GrantAdministratorBody,
} from './administrators.schema.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import type { AdministratorsService, AdministratorView } from './administrators.service.js';

function toAdministrator(user: AdministratorView): Static<typeof AdministratorResponse> {
  return { id: user.id, displayName: user.displayName, email: user.email, clinicId: user.clinicId };
}

export function administratorsController(service: AdministratorsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'listAdministrators',
          tags: ['admin'],
          summary: 'Everyone with admin access: admin accounts and vets who are also administrators',
          ...secured,
          response: { 200: AdministratorListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => (await service.list(request.user)).map(toAdministrator),
    );

    app.post(
      '',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'addAdministrator',
          tags: ['admin'],
          summary: 'Give a vet admin access, by email',
          ...secured,
          body: GrantAdministratorBody,
          response: { 201: AdministratorResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request, reply) =>
        reply.status(201).send(toAdministrator(await service.grant(request.user, request.body.email))),
    );

    app.delete(
      '/:id',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'removeAdministrator',
          tags: ['admin'],
          summary: 'Take admin access away from a vet (never the last administrator)',
          ...secured,
          params: IdParams,
          response: { 200: AdministratorListResponse, ...errorResponses(401, 403, 404, 409) },
        },
      },
      async (request, reply) => {
        await service.revoke(request.user, request.params.id);
        app.activeUsers.forget(request.params.id);
        return reply.status(200).send((await service.list(request.user)).map(toAdministrator));
      },
    );
  };
}
