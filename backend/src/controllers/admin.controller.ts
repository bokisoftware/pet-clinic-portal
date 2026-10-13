import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireRole } from '../common/auth.js'
import { AdminClinicListResponse } from '../schemas/admin.schema.js'
import { errorResponses } from '../schemas/common.schema.js'
import type { AdminService } from '../services/admin.service.js'

// /admin: cross-clinic reads for administrators (section 10). Knowledge and ask arrive in steps 16 and 21.

const admin = { preHandler: requireRole('admin'), security: [{ bearerAuth: [] }] }

export function adminController(service: AdminService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/clinics',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Every clinic, active or not (admin)',
          security: admin.security,
          response: { 200: AdminClinicListResponse, ...errorResponses(401, 403) },
        },
      },
      async () => service.listClinics(),
    )
  }
}
