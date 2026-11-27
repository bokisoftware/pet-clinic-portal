import type { UploadScanner } from '../../common/http/upload-scan.js';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import { photoReply } from './photo-reply.js';
import { readUpload } from '../../common/http/upload.js';
import { errorResponses, IdParams, NoBody, secured } from '../../common/schema.js';
import {
  ArchivePetResponse,
  CreatePetBody,
  PetListResponse,
  PetResponse,
  PhotoResponse,
  PhotoUploadBody,
  UpdatePetBody,
} from './pets.schema.js';
import type { PetPhotosService } from './pet-photos.service.js';
import type { PetsService } from './pets.service.js';

export function petsController(
  service: PetsService,
  photos: PetPhotosService,
  scanner: UploadScanner,
): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'listPets',
          tags: ['pets'],
          summary: 'My pets',
          ...secured,
          response: { 200: PetListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => service.listMine(request.user),
    );

    app.post(
      '',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'createPet',
          tags: ['pets'],
          summary: 'Add a pet (clinic copied from the owner)',
          ...secured,
          body: CreatePetBody,
          response: { 201: PetResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request, reply) => reply.status(201).send(await service.create(request.user, request.body)),
    );

    app.get(
      '/:id',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'getPet',
          tags: ['pets'],
          summary: 'One of my pets',
          ...secured,
          params: IdParams,
          response: { 200: PetResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.getMine(request.user, request.params.id),
    );

    app.patch(
      '/:id',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'updatePet',
          tags: ['pets'],
          summary: 'Rename one of my pets; the clinic keeps the other details',
          ...secured,
          params: IdParams,
          body: UpdatePetBody,
          response: { 200: PetResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) => service.update(request.user, request.params.id, request.body),
    );

    app.delete(
      '/:id',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'archivePet',
          tags: ['pets'],
          summary: 'Archive one of my pets; cancels its future appointments',
          ...secured,
          params: IdParams,
          response: { 200: ArchivePetResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        const result = await service.archive(request.user, request.params.id);
        return { pet: result.pet, cancelledAppointments: result.cancelledAppointments.length };
      },
    );

    app.get(
      '/:id/photo',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'getPetPhoto',
          tags: ['pets'],
          summary: 'The photo of one of my pets (image bytes; ETag + If-None-Match)',
          ...secured,
          params: IdParams,
          response: { 200: PhotoResponse, 304: NoBody, ...errorResponses(401, 403, 404) },
        },
      },
      async (request, reply) => {
        const photo = await photos.get(request.user, request.params.id);
        const answer = photoReply(request.headers['if-none-match'], photo);
        return reply.status(answer.status).headers(answer.headers).send(answer.body);
      },
    );

    app.put(
      '/:id/photo',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'replacePetPhoto',
          tags: ['pets'],
          summary: 'Replace the photo of one of my pets (multipart field `file`, max 5 MB)',
          ...secured,
          consumes: ['multipart/form-data'],
          params: IdParams,
          body: PhotoUploadBody,
          response: { 200: PetResponse, ...errorResponses(400, 401, 403, 404, 413) },
        },
      },
      async (request) => {
        const upload = await readUpload(request.body.file);
        await scanner.check(request.headers.authorization, upload.data);
        return photos.upload(request.user, request.params.id, upload);
      },
    );

    app.delete(
      '/:id/photo',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'removePetPhoto',
          tags: ['pets'],
          summary: 'Remove the photo of one of my pets',
          ...secured,
          params: IdParams,
          response: { 200: PetResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => photos.remove(request.user, request.params.id),
    );
  };
}
