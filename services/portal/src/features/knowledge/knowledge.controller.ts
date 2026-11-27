import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import type { AdminService } from '../admin/admin.service.js';
import { CareArticle, CareArticleList } from './knowledge.schema.js';

export function knowledgeController(service: AdminService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'listCareArticles',
          tags: ['knowledge'],
          summary: 'Published care articles of my clinic and the shared ones, by title',
          ...secured,
          response: { 200: CareArticleList, ...errorResponses(401, 403) },
        },
      },
      async (request) => service.careArticles(request.user),
    );

    app.get(
      '/:id',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'getCareArticle',
          tags: ['knowledge'],
          summary: 'One published care article',
          ...secured,
          params: IdParams,
          response: { 200: CareArticle, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => service.careArticle(request.user, request.params.id),
    );
  };
}
