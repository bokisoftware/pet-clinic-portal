import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireRole } from '../common/auth.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import {
  ArchivePetResponse,
  CreatePetBody,
  PetListResponse,
  PetResponse,
  UpdatePetBody,
} from '../schemas/pets.schema.js'
import type { PetsService } from '../services/pets.service.js'

// /pets: the owner's own pets (section 10). The clinic always comes from the token.

const owner = { preHandler: requireRole('owner'), security: [{ bearerAuth: [] }] }

export function petsController(service: PetsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'My pets',
          security: owner.security,
          response: { 200: PetListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => service.listMine(request.user),
    )

    app.post(
      '',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'Add a pet (clinic copied from the owner)',
          security: owner.security,
          body: CreatePetBody,
          response: { 201: PetResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request, reply) => reply.status(201).send(await service.create(request.user, request.body)),
    )

    app.get(
      '/:id',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'One of my pets',
          security: owner.security,
          params: IdParams,
          response: { 200: PetResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.getMine(request.user, request.params.id),
    )

    app.patch(
      '/:id',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'Update one of my pets',
          security: owner.security,
          params: IdParams,
          body: UpdatePetBody,
          response: { 200: PetResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) => service.update(request.user, request.params.id, request.body),
    )

    app.delete(
      '/:id',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'Archive one of my pets; cancels its future appointments',
          security: owner.security,
          params: IdParams,
          response: { 200: ArchivePetResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        const result = await service.archive(request.user, request.params.id)
        return { pet: result.pet, cancelledAppointments: result.cancelledAppointments.length }
      },
    )
  }
}
