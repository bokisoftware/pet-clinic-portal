import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireAuth, requireRole } from '../common/auth.js'
import {
  AppointmentListResponse,
  AppointmentQuery,
  AppointmentResponse,
  AppointmentsListQuery,
  CancelAppointmentBody,
  CreateAppointmentBody,
} from '../schemas/appointments.schema.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import type { AppointmentDetail, AppointmentsService } from '../services/appointments.service.js'

// /appointments (section 10). Owners book; vets and admins drive the status machine.

const secured = { security: [{ bearerAuth: [] }] }

/** Flattens the repository view into the wire shape. */
function toResponse(view: AppointmentDetail) {
  const a = view.appointment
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
  }
}

export function appointmentsController(service: AppointmentsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireAuth,
        schema: {
          tags: ['appointments'],
          summary: 'Appointments (owner: own pets; vet: own clinic, ?mine; admin: ?clinicId + filters)',
          ...secured,
          querystring: AppointmentsListQuery,
          response: { 200: AppointmentListResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => {
        const { clinicId, ...filters } = request.query
        const views = await service.list(request.user, filters, clinicId)
        return views.map(toResponse)
      },
    )

    app.post(
      '',
      {
        preHandler: requireRole('owner'),
        schema: {
          tags: ['appointments'],
          summary: 'Book an appointment at my clinic',
          ...secured,
          body: CreateAppointmentBody,
          response: { 201: AppointmentResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request, reply) =>
        reply.status(201).send(toResponse(await service.create(request.user, request.body))),
    )

    app.get(
      '/:id',
      {
        preHandler: requireAuth,
        schema: {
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
    )

    app.post(
      '/:id/confirm',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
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
    )

    app.post(
      '/:id/cancel',
      {
        preHandler: requireAuth,
        schema: {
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
    )

    app.post(
      '/:id/complete',
      {
        preHandler: requireRole('vet'),
        schema: {
          tags: ['appointments'],
          summary: 'confirmed → completed (assigned vet)',
          ...secured,
          params: IdParams,
          response: { 200: AppointmentResponse, ...errorResponses(401, 403, 404, 409) },
        },
      },
      async (request) => toResponse(await service.complete(request.user, request.params.id)),
    )

    app.post(
      '/:id/no-show',
      {
        preHandler: requireRole('vet', 'admin'),
        schema: {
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
    )
  }
}
