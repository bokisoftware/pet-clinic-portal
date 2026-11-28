import '../../common/ai/features.js';
import type { Static } from '@sinclair/typebox';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Value } from '@sinclair/typebox/value';
import type { AnalyticsAnswer } from './agents/analytics.agent.js';
import { requireRole } from '../../common/auth/auth.js';
import {
  AdminClinicListResponse,
  ArticleListResponse,
  ArticleResponse,
  AskAdminBody,
  AskAdminResponse,
  CreateArticleBody,
  DraftArticleBody,
  DraftArticleResponse,
  ToolResult,
  UpdateArticleBody,
} from './admin.schema.js';
import { errorResponses, IdParams, NoBody, secured } from '../../common/schema.js';
import type { AdminService, ArticleWithChunks } from './admin.service.js';

function toArticle(stored: ArticleWithChunks): Static<typeof ArticleResponse> {
  return { ...stored.article, chunkCount: stored.chunkCount };
}

function toAnswer(answer: AnalyticsAnswer): Static<typeof AskAdminResponse> {
  return {
    answer: answer.answer,
    toolCalls: answer.toolCalls.map((call) => {
      const args: Record<string, string> = {};
      for (const [key, value] of Object.entries(call.arguments))
        args[key] = typeof value === 'string' ? value : JSON.stringify(value);
      return {
        name: call.name,
        arguments: args,
        result: Value.Check(ToolResult, call.result) ? call.result : { error: 'unexpected tool result' },
      };
    }),
  };
}

export function adminController(service: AdminService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/clinics',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'listAllClinics',
          tags: ['admin'],
          summary: 'Every clinic, active or not (admin)',
          ...secured,
          response: { 200: AdminClinicListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => service.listClinics(request.user),
    );

    app.get(
      '/knowledge',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'listKnowledgeArticles',
          tags: ['admin'],
          summary: 'Knowledge articles (admin)',
          ...secured,
          response: { 200: ArticleListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => (await service.listArticles(request.user)).map(toArticle),
    );

    app.post(
      '/knowledge',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'createKnowledgeArticle',
          tags: ['admin'],
          summary: 'Create an article; chunks and embeds it (admin)',
          ...secured,
          body: CreateArticleBody,
          response: { 201: ArticleResponse, ...errorResponses(400, 401, 403, 502) },
        },
      },
      async (request, reply) =>
        reply.status(201).send(toArticle(await service.createArticle(request.user, request.body))),
    );

    app.post(
      '/knowledge/draft',
      {
        preHandler: requireRole('admin'),
        config: { ai: 'article_drafts' },
        schema: {
          operationId: 'draftKnowledgeArticle',
          tags: ['admin'],
          summary: 'Draft an article body from its title with the local model (admin); nothing is saved',
          ...secured,
          body: DraftArticleBody,
          response: { 200: DraftArticleResponse, ...errorResponses(400, 401, 403, 502) },
        },
      },
      async (request) => ({
        body: await service.draftArticle(request.body.title, request.body.species ?? []),
      }),
    );

    app.post(
      '/ask',
      {
        preHandler: requireRole('admin'),
        config: { ai: 'data_questions' },
        schema: {
          operationId: 'askClinicData',
          tags: ['admin'],
          summary: 'Ask a natural-language question over clinic data (admin); read-only tools, max 5 calls',
          ...secured,
          body: AskAdminBody,
          response: { 200: AskAdminResponse, ...errorResponses(400, 401, 403, 502) },
        },
      },
      async (request) =>
        toAnswer(await service.ask(request.user, request.body.question, request.body.clinicId)),
    );

    app.patch(
      '/knowledge/:id',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'updateKnowledgeArticle',
          tags: ['admin'],
          summary: 'Update an article; re-embeds when the body changed (admin)',
          ...secured,
          params: IdParams,
          body: UpdateArticleBody,
          response: { 200: ArticleResponse, ...errorResponses(400, 401, 403, 404, 502) },
        },
      },
      async (request) =>
        toArticle(await service.updateArticle(request.user, request.params.id, request.body)),
    );

    app.delete(
      '/knowledge/:id',
      {
        preHandler: requireRole('admin'),
        schema: {
          operationId: 'deleteKnowledgeArticle',
          tags: ['admin'],
          summary: 'Delete an article and its search index entries (admin)',
          ...secured,
          params: IdParams,
          response: { 204: NoBody, ...errorResponses(401, 403, 404) },
        },
      },
      async (request, reply) => {
        await service.deleteArticle(request.user, request.params.id);
        return reply.status(204).send();
      },
    );
  };
}
