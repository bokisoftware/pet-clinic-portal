import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireRole } from '../common/auth.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import { PatientListResponse, PatientQuery, PatientResponse, PatientsQuery } from '../schemas/pets.schema.js'
import type { PatientView, PetsService } from '../services/pets.service.js'

// /patients: the vet/admin view of pets (section 10). Vets see their clinic; admins pass ?clinicId.

const staff = { preHandler: requireRole('vet', 'admin'), security: [{ bearerAuth: [] }] }

function toPatient(row: PatientView) {
  return {
    pet: row.pet,
    owner: {
      id: row.owner.id,
      displayName: row.ownerDisplayName,
      email: row.ownerEmail,
      phone: row.owner.phone,
    },
  }
}

export function patientsController(service: PetsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: staff.preHandler,
        schema: {
          tags: ['patients'],
          summary: 'Patients of a clinic (vet: own clinic; admin: ?clinicId required)',
          security: staff.security,
          querystring: PatientsQuery,
          response: { 200: PatientListResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => {
        const rows = await service.listPatients(
          request.user,
          request.query.clinicId,
          request.query.includeArchived ?? false,
        )
        return rows.map(toPatient)
      },
    )

    app.get(
      '/:id',
      {
        preHandler: staff.preHandler,
        schema: {
          tags: ['patients'],
          summary: 'One patient (vet: same clinic; admin: ?clinicId required)',
          security: staff.security,
          params: IdParams,
          querystring: PatientQuery,
          response: { 200: PatientResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) =>
        toPatient(await service.getPatient(request.user, request.params.id, request.query.clinicId)),
    )
  }
}
