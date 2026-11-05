import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../common/auth.js';
import { photoReply } from '../common/photo-reply.js';
import { readUpload } from '../common/upload.js';
import { SynopsisResponse } from '../schemas/appointments.schema.js';
import { errorResponses, IdParams, NoBody, secured } from '../schemas/common.schema.js';
import {
  CreatePatientBody,
  PatientListResponse,
  PatientQuery,
  PatientResponse,
  PatientsQuery,
  PetResponse,
  PhotoResponse,
  PhotoUploadBody,
} from '../schemas/pets.schema.js';
import type { AppointmentsService } from '../services/appointments.service.js';
import type { PetPhotosService } from '../services/pet-photos.service.js';
import type { PatientView, PetsService } from '../services/pets.service.js';

function toPatient(row: PatientView) {
  return {
    pet: row.pet,
    owner: {
      id: row.owner.id,
      displayName: row.ownerDisplayName,
      email: row.ownerEmail,
      phone: row.owner.phone,
      portalActive: row.ownerPortalActive,
    },
  };
}

export function patientsController(
  service: PetsService,
  photos: PetPhotosService,
  appointments: AppointmentsService,
): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/:id/synopsis',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'getPatientSynopsis',
          tags: ['patients'],
          summary: "Short summary of the patient's history, written by the local model (vet of the clinic)",
          ...secured,
          params: IdParams,
          response: { 200: SynopsisResponse, ...errorResponses(401, 403, 404, 502) },
        },
      },
      async (request) => ({ lines: await appointments.patientSynopsis(request.user, request.params.id) }),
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
        return rows.map(toPatient);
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
        toPatient(await service.getPatient(request.user, request.params.id, request.query.clinicId)),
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
        const r = photoReply(request.headers['if-none-match'], photo);
        return reply.status(r.status).headers(r.headers).send(r.body);
      },
    );

    app.put(
      '/:id/photo',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
          operationId: 'replacePatientPhoto',
          tags: ['patients'],
          summary: 'Replace the photo of a patient (multipart field `file`, max 5 MB)',
          ...secured,
          consumes: ['multipart/form-data'],
          params: IdParams,
          querystring: PatientQuery,
          body: PhotoUploadBody,
          response: { 200: PetResponse, ...errorResponses(400, 401, 403, 404, 413) },
        },
      },
      async (request) =>
        photos.upload(
          request.user,
          request.params.id,
          await readUpload(request.body.file),
          request.query.clinicId,
        ),
    );
  };
}
