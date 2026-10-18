import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireRole } from '../common/auth.js'
import { ValidationError } from '../common/errors.js'
import { errorResponses, IdParams, NoBody } from '../schemas/common.schema.js'
import {
  ArchivePetResponse,
  CreatePetBody,
  PetListResponse,
  PetResponse,
  PhotoResponse,
  PhotoUploadBody,
  UpdatePetBody,
} from '../schemas/pets.schema.js'
import type { PetPhotosService } from '../services/pet-photos.service.js'
import type { PetsService } from '../services/pets.service.js'

// /pets: the owner's own pets (section 10). The clinic always comes from the token.

const owner = { preHandler: requireRole('owner'), security: [{ bearerAuth: [] }] }

export function petsController(service: PetsService, photos: PetPhotosService): FastifyPluginAsyncTypebox {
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

    // ---- photo (ADR 0011) ----------------------------------------------------------------------

    app.get(
      '/:id/photo',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'The photo of one of my pets (image bytes; ETag + If-None-Match)',
          security: owner.security,
          params: IdParams,
          response: { 200: PhotoResponse, 304: NoBody, ...errorResponses(401, 403, 404) },
        },
      },
      async (request, reply) => {
        const photo = await photos.get(request.user, request.params.id)
        const r = photoReply(request.headers['if-none-match'], photo)
        return reply.status(r.status).headers(r.headers).send(r.body)
      },
    )

    app.put(
      '/:id/photo',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'Replace the photo of one of my pets (multipart field `file`, max 5 MB)',
          security: owner.security,
          consumes: ['multipart/form-data'],
          params: IdParams,
          body: PhotoUploadBody,
          response: { 200: PetResponse, ...errorResponses(400, 401, 403, 404, 413) },
        },
      },
      async (request) => photos.upload(request.user, request.params.id, await readUpload(request.body.file)),
    )

    app.delete(
      '/:id/photo',
      {
        preHandler: owner.preHandler,
        schema: {
          tags: ['pets'],
          summary: 'Remove the photo of one of my pets',
          security: owner.security,
          params: IdParams,
          response: { 200: PetResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => photos.remove(request.user, request.params.id),
    )
  }
}

export type PhotoReply = { status: 200 | 304; headers: Record<string, string>; body: Buffer | undefined }

/** Strong ETag from the hash; a matching If-None-Match means 304 and no body. */
export function photoReply(
  ifNoneMatch: string | undefined,
  photo: { sha256: string; contentType: string; byteSize: number; data: Buffer },
): PhotoReply {
  const etag = `"${photo.sha256}"`
  if (ifNoneMatch === etag) return { status: 304, headers: { ETag: etag }, body: undefined }
  return {
    status: 200,
    headers: {
      'Content-Type': photo.contentType,
      'Content-Length': String(photo.byteSize),
      ETag: etag,
      'Cache-Control': 'private, max-age=31536000',
    },
    body: photo.data,
  }
}

/** The multipart part as bytes; @fastify/multipart truncates at the size limit, which is a 400 here. */
export async function readUpload(file: { toBuffer: () => Promise<Buffer>; file: { truncated: boolean } }) {
  const data = await file.toBuffer()
  if (file.file.truncated)
    throw new ValidationError('The file is too large', [{ path: 'file', message: 'Larger than 5 MB' }])
  return { data }
}
