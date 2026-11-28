import type { Static } from '@sinclair/typebox';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import {
  ClientInviteResponse,
  ClientListResponse,
  ClientResponse,
  ClientsQuery,
  CreateClientBody,
} from './clients.schema.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import type { ClientsService, ClientView } from './clients.service.js';

function toClient(row: ClientView): Static<typeof ClientResponse> {
  return {
    id: row.owner.id,
    userId: row.owner.userId,
    displayName: row.displayName,
    email: row.email,
    phone: row.owner.phone,
    portalActive: row.portalActive,
    petCount: row.petCount,
  };
}

export function clientsController(service: ClientsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
          operationId: 'listClients',
          tags: ['clients'],
          summary: 'Pet owners of a clinic (vet: own clinic; admin: ?clinicId required)',
          ...secured,
          querystring: ClientsQuery,
          response: { 200: ClientListResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => (await service.list(request.user, request.query.clinicId)).map(toClient),
    );

    app.post(
      '',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'addClient',
          tags: ['clients'],
          summary: 'Add a pet owner to my clinic; they get portal access through an invite link',
          ...secured,
          body: CreateClientBody,
          response: { 201: ClientResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request, reply) =>
        reply.status(201).send(toClient(await service.create(request.user, request.body))),
    );

    app.post(
      '/:id/invite',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'createClientInvite',
          tags: ['clients'],
          summary: 'A one-time portal invite link for a client without portal access (valid 7 days)',
          ...secured,
          params: IdParams,
          response: { 200: ClientInviteResponse, ...errorResponses(401, 403, 404, 409) },
        },
      },
      async (request) => service.invite(request.user, request.params.id),
    );
  };
}
