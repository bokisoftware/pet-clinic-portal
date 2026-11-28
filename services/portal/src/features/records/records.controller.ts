import '../../common/ai/features.js';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireAuth, requireRole } from '../../common/auth/auth.js';
import { errorResponses, IdParams, NoBody, secured } from '../../common/schema.js';
import {
  CreateRecordBody,
  RecordExplanationParams,
  RecordExplanationResponse,
  RecordListResponse,
  RecordResponse,
  RecordsQuery,
  RefineNotesBody,
  RefinedNotesResponse,
  StructureNotesBody,
  VisitData,
  withExplainable,
} from './records.schema.js';
import type { RecordsService } from './records.service.js';

export function recordsController(service: RecordsService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/pets/:id/records',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'listPetRecords',
          tags: ['records'],
          summary: "A pet's records, newest first (owner: own; vet: same clinic; admin: ?clinicId)",
          ...secured,
          params: IdParams,
          querystring: RecordsQuery,
          response: { 200: RecordListResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) =>
        (await service.listForPet(request.user, request.params.id, request.query.clinicId)).map(
          withExplainable,
        ),
    );

    app.post(
      '/pets/:id/records',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'createRecord',
          tags: ['records'],
          summary: 'Add a record (owner: weight/medication/note; vet: every kind)',
          ...secured,
          params: IdParams,
          body: CreateRecordBody,
          response: { 201: RecordResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request, reply) =>
        reply
          .status(201)
          .send(withExplainable(await service.create(request.user, request.params.id, request.body))),
    );

    app.post(
      '/pets/:id/visit-notes/structure',
      {
        preHandler: requireRole('vet'),
        config: { ai: 'visit_notes' },
        schema: {
          operationId: 'structureVisitNotes',
          tags: ['records'],
          summary: 'Turn raw visit notes into a structured visit draft (vet, same clinic); nothing is saved',
          ...secured,
          params: IdParams,
          body: StructureNotesBody,
          response: { 200: VisitData, ...errorResponses(400, 401, 403, 404, 502) },
        },
      },
      async (request) => service.structureVisitNotes(request.user, request.params.id, request.body.rawNotes),
    );

    app.post(
      '/pets/:id/notes/refine',
      {
        preHandler: requireRole('vet'),
        config: { ai: 'visit_notes' },
        schema: {
          operationId: 'refineNotes',
          tags: ['records'],
          summary:
            "Rewrite a vet's quick notes as a clean clinical note, prose or SOAP (vet, same clinic); nothing is saved",
          ...secured,
          params: IdParams,
          body: RefineNotesBody,
          response: { 200: RefinedNotesResponse, ...errorResponses(400, 401, 403, 404, 502) },
        },
      },
      async (request) => ({
        refined: await service.refineNotes(
          request.user,
          request.params.id,
          request.body.notes,
          request.body.format,
        ),
      }),
    );

    app.get(
      '/pets/:id/records/:recordId/explanation',
      {
        preHandler: requireAuth,
        config: { ai: { owner: 'record_explanations' } },
        schema: {
          operationId: 'getRecordExplanation',
          tags: ['records'],
          summary:
            'A plain-language explanation of one lab, imaging, visit, medication or allergy record (same readers as the pet; cached per record)',
          ...secured,
          params: RecordExplanationParams,
          querystring: RecordsQuery,
          response: { 200: RecordExplanationResponse, ...errorResponses(400, 401, 403, 404, 502) },
        },
      },
      async (request) => ({
        text: await service.explain(
          request.user,
          request.params.id,
          request.params.recordId,
          request.query.clinicId,
        ),
      }),
    );

    app.delete(
      '/records/:id',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'deleteRecord',
          tags: ['records'],
          summary: 'Delete a record I added, within 24 hours of adding it',
          ...secured,
          params: IdParams,
          response: { 204: NoBody, ...errorResponses(401, 403, 404, 409) },
        },
      },
      async (request, reply) => {
        await service.remove(request.user, request.params.id);
        return reply.status(204).send();
      },
    );

    app.get(
      '/records/:id',
      {
        preHandler: requireAuth,
        schema: {
          operationId: 'getRecord',
          tags: ['records'],
          summary: 'One record (same readers as its pet)',
          ...secured,
          params: IdParams,
          querystring: RecordsQuery,
          response: { 200: RecordResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) =>
        withExplainable(await service.getById(request.user, request.params.id, request.query.clinicId)),
    );
  };
}
