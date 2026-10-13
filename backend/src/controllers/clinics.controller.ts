import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import {
  ClinicListResponse,
  ClinicResponse,
  SlugParams,
  StaffListResponse,
} from '../schemas/clinics.schema.js'
import { errorResponses } from '../schemas/common.schema.js'
import type { ClinicsService } from '../services/clinics.service.js'

// Public read side of /clinics (section 10). Admin write side and availability arrive in step 5.

export function clinicsController(service: ClinicsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        schema: { tags: ['clinics'], summary: 'Active clinics', response: { 200: ClinicListResponse } },
      },
      async () => service.listActive(),
    )

    app.get(
      '/:slug',
      {
        schema: {
          tags: ['clinics'],
          summary: 'Clinic by slug',
          params: SlugParams,
          response: { 200: ClinicResponse, ...errorResponses(404) },
        },
      },
      async (request) => service.getBySlug(request.params.slug),
    )

    app.get(
      '/:slug/staff',
      {
        schema: {
          tags: ['clinics'],
          summary: 'Active vets of a clinic',
          params: SlugParams,
          response: { 200: StaffListResponse, ...errorResponses(404) },
        },
      },
      async (request) => service.listStaff(request.params.slug),
    )
  }
}
