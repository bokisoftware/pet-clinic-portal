import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../common/auth.js';
import { errorResponses, secured } from '../schemas/common.schema.js';
import { MedicationListResponse, MedicationsQuery } from '../schemas/medications.schema.js';
import type { MedicationsService, MedicationView } from '../services/medications.service.js';

function toMedication(row: MedicationView) {
  const { searchText: _searchText, ...rest } = row;
  return rest;
}

export function medicationsController(service: MedicationsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireRole('vet', 'owner'),
        schema: {
          operationId: 'searchMedications',
          tags: ['medications'],
          summary:
            'Search UK-authorised veterinary medicines by name or active substance (VMD Product Information Database, Open Government Licence v3.0); products for the given species come first',
          ...secured,
          querystring: MedicationsQuery,
          response: { 200: MedicationListResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) =>
        (await service.search(request.user, request.query.q, request.query.species, request.query.limit)).map(
          toMedication,
        ),
    );
  };
}
