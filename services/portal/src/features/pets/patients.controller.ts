import type { Actor } from '../../common/auth/actor.js';
import '../../common/ai/features.js';
import type { Static } from '@sinclair/typebox';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import { photoReply } from './photo-reply.js';
import { SynopsisResponse } from '../appointments/appointments.schema.js';
import { errorResponses, IdParams, NoBody, secured } from '../../common/schema.js';
import {
  UpdatePatientBody,
  CreatePatientBody,
  PatientListResponse,
  PatientQuery,
  PatientResponse,
  PatientsQuery,
  PhotoResponse,
} from './pets.schema.js';
import type { VisitAssistantService } from '../appointments/visit-assistant.service.js';
import type { PetPhotosService } from './pet-photos.service.js';
import type { PatientView, PetsService } from './pets.service.js';

function toPatient(row: PatientView, viewer?: Actor): Static<typeof PatientResponse> {
  const hidden = viewer?.role === 'admin';
  return {
    pet: row.pet,
    owner: {
      id: row.owner.id,
      displayName: row.ownerDisplayName,
      email: hidden ? '' : row.ownerEmail,
      phone: hidden ? '' : row.owner.phone,
      portalActive: row.ownerPortalActive,
    },
  };
}

export function patientsController(
  service: PetsService,
  photos: PetPhotosService,
  visits: VisitAssistantService,
): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/:id/synopsis',
      {
        preHandler: requireRole('vet'),
        config: { ai: 'patient_summary' },
        schema: {
          operationId: 'getPatientSynopsis',
          tags: ['patients'],
          summary: "Short summary of the patient's history, written by the local model (vet of the clinic)",
          ...secured,
          params: IdParams,
          response: { 200: SynopsisResponse, ...errorResponses(401, 403, 404, 502) },
        },
      },
      async (request) => ({ lines: await visits.patientSynopsis(request.user, request.params.id) }),
    );

    app.get(
      '',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
          operationId: 'listPatients',
          tags: ['patients'],
          summary: 'Patients of a clinic (vet: own clinic; admin: ?clinicId required)',
          ...secured,
          querystring: PatientsQuery,
          response: { 200: PatientListResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => {
        const rows = await service.listPatients(
          request.user,
          request.query.clinicId,
          request.query.includeArchived ?? false,
        );
        return rows.map((row) => toPatient(row, request.user));
      },
    );

    app.post(
      '',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'createPatient',
          tags: ['patients'],
          summary: 'Add a patient for a client of my clinic',
          ...secured,
          body: CreatePatientBody,
          response: { 201: PatientResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request, reply) => {
        const { ownerId, ...pet } = request.body;
        return reply.status(201).send(toPatient(await service.createPatient(request.user, ownerId, pet)));
      },
    );

    app.delete(
      '/:id',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'archivePatient',
          tags: ['patients'],
          summary: 'Archive a patient of my clinic; cancels its future appointments',
          ...secured,
          params: IdParams,
          response: { 200: PatientResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => toPatient((await service.archivePatient(request.user, request.params.id)).row),
    );

    app.post(
      '/:id/restore',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'restorePatient',
          tags: ['patients'],
          summary: 'Bring an archived patient of my clinic back',
          ...secured,
          params: IdParams,
          body: NoBody,
          response: { 200: PatientResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => toPatient(await service.restorePatient(request.user, request.params.id)),
    );

    app.patch(
      '/:id',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'updatePatient',
          tags: ['patients'],
          summary:
            'Correct the details of a patient of my clinic (name, species, breed, sex, birth date, microchip)',
          ...secured,
          params: IdParams,
          body: UpdatePatientBody,
          response: { 200: PatientResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) =>
        toPatient(await service.updatePatient(request.user, request.params.id, request.body)),
    );

    app.get(
      '/:id',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
          operationId: 'getPatient',
          tags: ['patients'],
          summary: 'One patient (vet: same clinic; admin: ?clinicId required)',
          ...secured,
          params: IdParams,
          querystring: PatientQuery,
          response: { 200: PatientResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) =>
        toPatient(
          await service.getPatient(request.user, request.params.id, request.query.clinicId),
          request.user,
        ),
    );

    app.get(
      '/:id/photo',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
          operationId: 'getPatientPhoto',
          tags: ['patients'],
          summary: 'The photo of a patient (image bytes; ETag + If-None-Match)',
          ...secured,
          params: IdParams,
          querystring: PatientQuery,
          response: { 200: PhotoResponse, 304: NoBody, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request, reply) => {
        const photo = await photos.get(request.user, request.params.id, request.query.clinicId);
        const answer = photoReply(request.headers['if-none-match'], photo);
        return reply.status(answer.status).headers(answer.headers).send(answer.body);
      },
    );
  };
}
