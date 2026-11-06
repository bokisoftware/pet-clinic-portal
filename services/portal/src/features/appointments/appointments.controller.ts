import type { Static } from '@sinclair/typebox';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireAuth, requireRole } from '../../common/auth/auth.js';
import {
  AppointmentListResponse,
  AppointmentQuery,
  AppointmentResponse,
  AppointmentsQuery,
  BriefResponse,
  CancelAppointmentBody,
  CreateAppointmentBody,
  HomeCareDraftResponse,
  PrepResponse,
  SynopsisResponse,
} from './appointments.schema.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import { withExplainable } from '../records/records.schema.js';
import type { AppointmentDetail, AppointmentsService, Brief } from './appointments.service.js';

function toResponse(view: AppointmentDetail): Static<typeof AppointmentResponse> {
  const a = view.appointment;
  return {
    id: a.id,
    petId: a.petId,
    clinicId: a.clinicId,
    vetUserId: a.vetUserId,
    startsAt: a.startsAt,
    endsAt: a.endsAt,
    status: a.status,
    reason: a.reason,
    urgency: a.urgency,
    triageNote: a.triageNote,
    cancelledByUserId: a.cancelledByUserId,
    cancelReason: a.cancelReason,
    createdAt: a.createdAt,
    petName: view.petName,
    petSpecies: view.petSpecies,
    ownerId: view.ownerId,
    ownerDisplayName: view.ownerDisplayName,
    vetDisplayName: view.vetDisplayName,
  };
}

function toBrief(b: Brief): Static<typeof BriefResponse> {
  return { ...b, appointment: toResponse(b.appointment), lastRecords: b.lastRecords.map(withExplainable) };
}

export function appointmentsController(service: AppointmentsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/:id/brief',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'getAppointmentBrief',
          tags: ['appointments'],
          summary:
            'Pre-visit brief (vet of the clinic): reason, triage, last records, due vaccinations, weight trend',
          ...secured,
          params: IdParams,
          response: { 200: BriefResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => toBrief(await service.brief(request.user, request.params.id)),
    );

    app.get(
      '/:id/synopsis',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'getAppointmentSynopsis',
          tags: ['appointments'],
          summary:
            "Pre-visit synopsis of the patient's history, written by the local model (vet of the clinic)",
          ...secured,
          params: IdParams,
          response: { 200: SynopsisResponse, ...errorResponses(401, 403, 404, 502) },
        },
      },
      async (request) => ({ lines: await service.synopsis(request.user, request.params.id) }),
    );

    app.get(
      '/:id/home-care/draft',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'draftHomeCare',
          tags: ['appointments'],
          summary:
            'Draft owner-facing home-care instructions from the records of a completed visit (vet of the clinic)',
          ...secured,
          params: IdParams,
          response: { 200: HomeCareDraftResponse, ...errorResponses(401, 403, 404, 409, 502) },
        },
      },
      async (request) => ({ text: await service.homeCareDraft(request.user, request.params.id) }),
    );

    app.get(
      '/:id/prep',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'getAppointmentPrep',
          tags: ['appointments'],
          summary:
            'How to prepare for the visit, written by the model and cached for a day (owner: own pets; vet)',
          ...secured,
          params: IdParams,
          response: { 200: PrepResponse, ...errorResponses(401, 403, 404, 502) },
        },
      },
      async (request) => ({ lines: await service.prep(request.user, request.params.id) }),
    );

    app.get(
      '',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'listAppointments',
          tags: ['appointments'],
          summary: 'Appointments (owner: own pets; vet: own clinic, ?mine; admin: ?clinicId + filters)',
          ...secured,
          querystring: AppointmentsQuery,
          response: { 200: AppointmentListResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => {
        const { clinicId, ...filters } = request.query;
        const views = await service.list(request.user, filters, clinicId);
        return views.map(toResponse);
      },
    );

    app.post(
      '',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'createAppointment',
          tags: ['appointments'],
          summary: 'Book an appointment (owner: own pet, requested; vet: a patient of the clinic, confirmed)',
          ...secured,
          body: CreateAppointmentBody,
          response: { 201: AppointmentResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request, reply) =>
        reply.status(201).send(toResponse(await service.create(request.user, request.body))),
    );

    app.get(
      '/:id',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'getAppointment',
          tags: ['appointments'],
          summary: 'One appointment',
          ...secured,
          params: IdParams,
          querystring: AppointmentQuery,
          response: { 200: AppointmentResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) =>
        toResponse(await service.get(request.user, request.params.id, request.query.clinicId)),
    );

    app.post(
      '/:id/confirm',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
          operationId: 'confirmAppointment',
          tags: ['appointments'],
          summary: 'requested → confirmed (vet of the clinic, admin)',
          ...secured,
          params: IdParams,
          querystring: AppointmentQuery,
          response: { 200: AppointmentResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) =>
        toResponse(await service.confirm(request.user, request.params.id, request.query.clinicId)),
    );

    app.post(
      '/:id/cancel',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'cancelAppointment',
          tags: ['appointments'],
          summary: 'Cancel (owner: own, ≥2h before; vet/admin: always, with a reason)',
          ...secured,
          params: IdParams,
          querystring: AppointmentQuery,
          body: CancelAppointmentBody,
          response: { 200: AppointmentResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) =>
        toResponse(
          await service.cancel(request.user, request.params.id, request.body.reason, request.query.clinicId),
        ),
    );

    app.post(
      '/:id/complete',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'completeAppointment',
          tags: ['appointments'],
          summary: 'confirmed → completed (assigned vet)',
          ...secured,
          params: IdParams,
          response: { 200: AppointmentResponse, ...errorResponses(401, 403, 404, 409) },
        },
      },
      async (request) => toResponse(await service.complete(request.user, request.params.id)),
    );

    app.post(
      '/:id/no-show',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
          operationId: 'markAppointmentNoShow',
          tags: ['appointments'],
          summary: 'confirmed → no_show (vet of the clinic, admin)',
          ...secured,
          params: IdParams,
          querystring: AppointmentQuery,
          response: { 200: AppointmentResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) =>
        toResponse(await service.noShow(request.user, request.params.id, request.query.clinicId)),
    );
  };
}
