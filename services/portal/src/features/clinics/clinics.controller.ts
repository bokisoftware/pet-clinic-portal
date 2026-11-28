import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { optionalViewer, requireRole } from '../../common/auth/auth.js';
import { DEFAULT_DURATION_MINUTES } from '../../common/booking.js';
import {
  AvailabilityQuery,
  AvailabilityResponse,
  ClinicResponse,
  CreateClinicBody,
  CreateStaffBody,
  DeactivateClinicResponse,
  DeactivateStaffResponse,
  SlugParams,
  StaffDetailResponse,
  StaffListResponse,
  StaffParams,
  TeamResponse,
  UpdateClinicBody,
  UpdateStaffBody,
} from './clinics.schema.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import type { ClinicsService } from './clinics.service.js';

export function clinicsController(service: ClinicsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.post(
      '',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'createClinic',
          tags: ['clinics'],
          summary: 'Create a clinic (admin)',
          ...secured,
          body: CreateClinicBody,
          response: { 201: ClinicResponse, ...errorResponses(400, 401, 403, 409) },
        },
      },
      async (request, reply) => reply.status(201).send(await service.create(request.body, request.user)),
    );

    app.get(
      '/:slug',
      {
        schema: {
          operationId: 'getClinic',
          tags: ['clinics'],
          summary: 'Clinic by slug',
          params: SlugParams,
          response: { 200: ClinicResponse, ...errorResponses(404) },
        },
      },
      async (request) => service.getBySlug(request.params.slug),
    );

    app.patch(
      '/:id',
      {
        preHandler: requireRole('admin', 'vet'),
        schema: {
          operationId: 'updateClinic',
          tags: ['clinics'],
          summary: 'Update a clinic (admin, or a vet of the clinic)',
          ...secured,
          params: IdParams,
          body: UpdateClinicBody,
          response: { 200: ClinicResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) => service.update(request.params.id, request.body, request.user),
    );

    app.post(
      '/:id/deactivate',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'deactivateClinic',
          tags: ['clinics'],
          summary: 'Deactivate a clinic, its staff and owners; cancel open appointments (admin)',
          ...secured,
          params: IdParams,
          response: { 200: DeactivateClinicResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        const result = await service.deactivate(request.params.id, request.user);
        return { ...result, cancelledAppointments: result.cancelledAppointments.length };
      },
    );

    app.post(
      '/:id/reactivate',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'reactivateClinic',
          tags: ['clinics'],
          summary: 'Reactivate a clinic and the accounts that were switched off with it (admin)',
          ...secured,
          params: IdParams,
          response: { 200: ClinicResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.reactivate(request.params.id, request.user),
    );

    app.get(
      '/:slug/staff',
      {
        schema: {
          operationId: 'listClinicStaff',
          tags: ['clinics'],
          summary: 'Active vets of a clinic',
          params: SlugParams,
          response: { 200: StaffListResponse, ...errorResponses(404) },
        },
      },
      async (request) => service.listStaff(request.params.slug),
    );

    app.post(
      '/:id/staff',
      {
        preHandler: requireRole('admin', 'vet'),
        schema: {
          operationId: 'createStaffMember',
          tags: ['clinics'],
          summary: 'Create a vet in this clinic (admin or clinic manager)',
          ...secured,
          params: IdParams,
          body: CreateStaffBody,
          response: { 201: StaffDetailResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request, reply) =>
        reply.status(201).send(await service.createStaff(request.params.id, request.body, request.user)),
    );

    app.get(
      '/:id/team',
      {
        preHandler: requireRole('admin', 'vet'),
        schema: {
          operationId: 'listClinicTeam',
          tags: ['clinics'],
          summary: 'Every vet of the clinic with email, status and manager flag (admin or clinic staff)',
          ...secured,
          params: IdParams,
          response: { 200: TeamResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.listTeam(request.params.id, request.user),
    );

    app.patch(
      '/:id/staff/:userId',
      {
        preHandler: requireRole('admin', 'vet'),
        schema: {
          operationId: 'updateStaffMember',
          tags: ['clinics'],
          summary: 'Update a staff member (admin, or the vet themself)',
          ...secured,
          params: StaffParams,
          body: UpdateStaffBody,
          response: { 200: StaffDetailResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) =>
        service.updateStaff(request.params.id, request.params.userId, request.body, request.user),
    );

    app.post(
      '/:id/staff/:userId/deactivate',
      {
        preHandler: requireRole('admin', 'vet'),
        schema: {
          operationId: 'deactivateStaffMember',
          tags: ['clinics'],
          summary: 'Deactivate a vet and cancel their open appointments (admin or clinic manager)',
          ...secured,
          params: StaffParams,
          response: { 200: DeactivateStaffResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        const result = await service.deactivateStaff(request.params.id, request.params.userId, request.user);
        return { staff: result.staff, cancelledAppointments: result.cancelledAppointments.length };
      },
    );

    app.post(
      '/:id/staff/:userId/reactivate',
      {
        preHandler: requireRole('admin', 'vet'),
        schema: {
          operationId: 'reactivateStaffMember',
          tags: ['clinics'],
          summary: 'Let a deactivated vet sign in again (admin or clinic manager)',
          ...secured,
          params: StaffParams,
          response: { 200: StaffDetailResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.reactivateStaff(request.params.id, request.params.userId, request.user),
    );

    app.get(
      '/:slug/availability',
      {
        schema: {
          operationId: 'getAvailability',
          tags: ['clinics'],
          summary:
            "Free slots of a vet on a date (the clinic's own vets also see slots within the next hour)",
          params: SlugParams,
          querystring: AvailabilityQuery,
          response: { 200: AvailabilityResponse, ...errorResponses(400, 404) },
        },
      },
      async (request) => {
        const { vetUserId, date, durationMinutes } = request.query;
        const user = await optionalViewer(request);
        const viewer = user?.role === 'vet' ? user.clinicId : undefined;
        return service.availability(
          request.params.slug,
          { vetUserId, date, durationMinutes: durationMinutes ?? DEFAULT_DURATION_MINUTES },
          viewer,
        );
      },
    );
  };
}
