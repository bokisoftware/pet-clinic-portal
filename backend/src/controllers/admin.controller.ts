import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { Value } from '@sinclair/typebox/value'
import { requireRole } from '../common/auth.js'
import {
  AdminClinicListResponse,
  ArticleListResponse,
  ArticleResponse,
  AskAdminBody,
  AskAdminResponse,
  CreateArticleBody,
  ToolResult,
  UpdateArticleBody,
} from '../schemas/admin.schema.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import type { AdminService, ArticleWithChunks } from '../services/admin.service.js'
import type { AnalyticsAnswer } from '../common/ai/agents/analytics.agent.js'

// /admin: cross-clinic reads and the knowledge base for administrators (section 10). /admin/ask arrives in step 21.

const admin = { preHandler: requireRole('admin'), security: [{ bearerAuth: [] }] }

function toArticle(r: ArticleWithChunks) {
  return { ...r.article, chunkCount: r.chunkCount }
}

/** The trace on the wire: string arguments and results that fit the documented union. */
function toAnswer(a: AnalyticsAnswer) {
  return {
    answer: a.answer,
    toolCalls: a.toolCalls.map((t) => {
      const args: Record<string, string> = {}
      for (const [k, v] of Object.entries(t.arguments))
        args[k] = typeof v === 'string' ? v : JSON.stringify(v)
      return {
        name: t.name,
        arguments: args,
        result: Value.Check(ToolResult, t.result) ? t.result : { error: 'unexpected tool result' },
      }
    }),
  }
}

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

    app.get(
      '/knowledge',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Knowledge articles (admin)',
          security: admin.security,
          response: { 200: ArticleListResponse, ...errorResponses(401, 403) },
        },
      },
      async () => (await service.listArticles()).map(toArticle),
    )

    app.post(
      '/knowledge',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Create an article; chunks and embeds it (admin)',
          security: admin.security,
          body: CreateArticleBody,
          response: { 201: ArticleResponse, ...errorResponses(400, 401, 403, 502) },
        },
      },
      async (request, reply) => reply.status(201).send(toArticle(await service.createArticle(request.body))),
    )

    app.post(
      '/ask',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Ask a natural-language question over clinic data (admin); read-only tools, max 5 calls',
          security: admin.security,
          body: AskAdminBody,
          response: { 200: AskAdminResponse, ...errorResponses(400, 401, 403, 502) },
        },
      },
      async (request) => toAnswer(await service.ask(request.body.question, request.body.clinicId)),
    )

    app.patch(
      '/knowledge/:id',
      {
        preHandler: admin.preHandler,
        schema: {
          tags: ['admin'],
          summary: 'Update an article; re-embeds when the body changed (admin)',
          security: admin.security,
          params: IdParams,
          body: UpdateArticleBody,
          response: { 200: ArticleResponse, ...errorResponses(400, 401, 403, 404, 502) },
        },
      },
      async (request) => toArticle(await service.updateArticle(request.params.id, request.body)),
    )
  }
}
