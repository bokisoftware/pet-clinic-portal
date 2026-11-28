import '../../common/ai/features.js';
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
  RescheduleAppointmentBody,
  CreateAppointmentBody,
  HomeCareDraftResponse,
  PrepResponse,
  SynopsisResponse,
} from './appointments.schema.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import { withExplainable } from '../records/records.schema.js';
import type { AppointmentDetail, AppointmentsService } from './appointments.service.js';
import type { Brief, VisitAssistantService } from './visit-assistant.service.js';

function toResponse(view: AppointmentDetail): Static<typeof AppointmentResponse> {
  const { appointment } = view;
  return {
    id: appointment.id,
    petId: appointment.petId,
    clinicId: appointment.clinicId,
    vetUserId: appointment.vetUserId,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    status: appointment.status,
    reason: appointment.reason,
    urgency: appointment.urgency,
    triageNote: appointment.triageNote,
    cancelledByUserId: appointment.cancelledByUserId,
    cancelReason: appointment.cancelReason,
    createdAt: appointment.createdAt,
    petName: view.petName,
    petSpecies: view.petSpecies,
    ownerId: view.ownerId,
    ownerDisplayName: view.ownerDisplayName,
    vetDisplayName: view.vetDisplayName,
  };
}

function toBrief(brief: Brief): Static<typeof BriefResponse> {
  return {
    ...brief,
    appointment: toResponse(brief.appointment),
    lastRecords: brief.lastRecords.map(withExplainable),
  };
}

export function appointmentsController(
  service: AppointmentsService,
  visits: VisitAssistantService,
): FastifyPluginAsyncTypebox {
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
      async (request) => toBrief(await visits.brief(request.user, request.params.id)),
    );

    app.get(
      '/:id/synopsis',
      {
        preHandler: requireRole('vet'),
        config: { ai: 'patient_summary' },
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
      async (request) => ({ lines: await visits.synopsis(request.user, request.params.id) }),
    );

    app.get(
      '/:id/home-care/draft',
      {
        preHandler: requireRole('vet'),
        config: { ai: 'home_care' },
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
      async (request) => ({ text: await visits.homeCareDraft(request.user, request.params.id) }),
    );

    app.get(
      '/:id/prep',
      {
        preHandler: requireRole('owner', 'vet'),
        config: { ai: { owner: 'visit_prep' } },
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
      async (request) => ({ lines: await visits.prep(request.user, request.params.id) }),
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
      '/:id/reschedule',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'rescheduleAppointment',
          tags: ['appointments'],
          summary:
            'Move an upcoming appointment to another free time, optionally another vet (owner: own, ≥2h before, back to requested; vet: stays as it was)',
          ...secured,
          params: IdParams,
          body: RescheduleAppointmentBody,
          response: { 200: AppointmentResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) => toResponse(await service.reschedule(request.user, request.params.id, request.body)),
    );

    app.post(
      '/:id/confirm',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'confirmAppointment',
          tags: ['appointments'],
          summary: 'requested → confirmed (vet of the clinic)',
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
          summary: 'Cancel (owner: own, ≥2h before; vet: always, with a reason)',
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
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'markAppointmentNoShow',
          tags: ['appointments'],
          summary: 'confirmed → no_show (vet of the clinic)',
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
