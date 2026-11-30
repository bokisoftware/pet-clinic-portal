import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireService } from '../../common/auth/auth.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import {
  CampaignAudienceBody,
  CampaignAudienceResponse,
  ReportDataResponse,
  UserContactResponse,
} from './internal.schema.js';
import type { CampaignsService } from '../campaigns/campaigns.service.js';
import type { ReportsService } from './reports.service.js';

export function internalController(
  service: ReportsService,
  campaigns: CampaignsService,
): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.post(
      '/campaign-audience',
      {
        preHandler: requireService,
        schema: {
          operationId: 'selectCampaignAudience',
          hide: true,
          tags: ['internal'],
          summary:
            'The active owners of a clinic that a campaign audience filter selects (service token only)',
          ...secured,
          body: CampaignAudienceBody,
          response: { 200: CampaignAudienceResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) => campaigns.resolveAudience(request.body.clinicId, request.body.filter),
    );

    app.get(
      '/users/:id/contact',
      {
        preHandler: requireService,
        schema: {
          operationId: 'getUserContact',
          hide: true,
          tags: ['internal'],
          summary: 'Email, name, role, clinic and manager flag of one user (service token only)',
          ...secured,
          params: IdParams,
          response: { 200: UserContactResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => campaigns.contact(request.params.id),
    );

    app.get(
      '/appointments/:id/report-data',
      {
        preHandler: requireService,
        schema: {
          operationId: 'getReportData',
          hide: true,
          tags: ['internal'],
          summary:
            "Everything a visit report needs: the appointment, clinic, pet, owner, vet and that day's records (service token only)",
          ...secured,
          params: IdParams,
          response: { 200: ReportDataResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        const { view, clinic, pet, owner, ownerUser, records } = await service.appointmentReport(
          request.params.id,
        );
        const appointment = view.appointment;
        return {
          appointment: {
            id: appointment.id,
            startsAt: appointment.startsAt,
            endsAt: appointment.endsAt,
            status: appointment.status,
            reason: appointment.reason,
            triageNote: appointment.triageNote,
          },
          clinic: { id: clinic.id, name: clinic.name, address: clinic.address, timezone: clinic.timezone },
          pet: {
            id: pet.id,
            name: pet.name,
            species: pet.species,
            breed: pet.breed,
            sex: pet.sex,
            birthDate: pet.birthDate,
            microchip: pet.microchip,
          },
          owner: {
            id: owner.id,
            userId: ownerUser.id,
            displayName: ownerUser.displayName,
            email: ownerUser.email,
            phone: owner.phone,
          },
          vet: { id: appointment.vetUserId, displayName: view.vetDisplayName },
          records: records.map((record) => ({
            kind: record.kind,
            occurredAt: record.occurredAt,
            data: record.data,
            summary: record.summary,
          })),
        };
      },
    );
  };
}
