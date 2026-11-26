import '../../common/ai/features.js';
import type { Static } from '@sinclair/typebox';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { requireRole } from '../../common/auth/auth.js';
import type { AssistantConversationSchema, AssistantMessageSchema } from './assistant.schema.js';
import {
  AskBody,
  AskResponse,
  AssistantConversationListResponse,
  AssistantConversationsQuery,
  AssistantThreadResponse,
} from './assistant.schema.js';
import { errorResponses, IdParams, NoBody, secured } from '../../common/schema.js';
import type {
  AssistantConversationView,
  AssistantMessageView,
  AssistantService,
} from './assistant.service.js';

function toConversation(row: AssistantConversationView): Static<typeof AssistantConversationSchema> {
  return {
    id: row.id,
    petId: row.petId,
    title: row.title,
    messageCount: row.messageCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toMessage(row: AssistantMessageView): Static<typeof AssistantMessageSchema> {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    citations: row.citations,
    ...(row.suggestedAppointment ? { suggestedAppointment: row.suggestedAppointment } : {}),
    createdAt: row.createdAt,
  };
}

export function assistantController(service: AssistantService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.post(
      '/pets/:id/assistant',
      {
        preHandler: requireRole('owner'),
        config: { ai: 'assistant' },
        schema: {
          operationId: 'askAssistant',
          tags: ['assistant'],
          summary:
            "Ask the assistant about one of my pets (grounded in its records and the clinic's knowledge); without a conversationId it starts a conversation",
          ...secured,
          params: IdParams,
          body: AskBody,
          response: { 200: AskResponse, ...errorResponses(400, 401, 403, 404, 429, 502) },
        },
      },
      async (request) =>
        service.ask(request.user, request.params.id, request.body.question, request.body.conversationId),
    );

    app.post(
      '/assistant',
      {
        preHandler: requireRole('owner'),
        config: { ai: 'assistant' },
        schema: {
          operationId: 'askAssistantGenerally',
          tags: ['assistant'],
          summary:
            "Ask the assistant a general question, answered from the clinic's knowledge; without a conversationId it starts a conversation",
          ...secured,
          body: AskBody,
          response: { 200: AskResponse, ...errorResponses(400, 401, 403, 404, 429, 502) },
        },
      },
      async (request) => service.ask(request.user, null, request.body.question, request.body.conversationId),
    );

    app.get(
      '/assistant/conversations',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'listAssistantConversations',
          tags: ['assistant'],
          summary: 'My assistant conversations, newest first, optionally for one pet',
          ...secured,
          querystring: AssistantConversationsQuery,
          response: { 200: AssistantConversationListResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request) => (await service.list(request.user, request.query.petId)).map(toConversation),
    );

    app.get(
      '/assistant/conversations/:id',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'getAssistantConversation',
          tags: ['assistant'],
          summary: 'One of my assistant conversations with its messages, oldest first',
          ...secured,
          params: IdParams,
          response: { 200: AssistantThreadResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) => {
        const thread = await service.conversation(request.user, request.params.id);
        return {
          conversation: toConversation({
            ...thread.conversation,
            messageCount: thread.messages.length,
          }),
          messages: thread.messages.map(toMessage),
        };
      },
    );

    app.delete(
      '/assistant/conversations/:id',
      {
        preHandler: requireRole('owner'),
        schema: {
          operationId: 'deleteAssistantConversation',
          tags: ['assistant'],
          summary: 'Delete one of my assistant conversations and its messages',
          ...secured,
          params: IdParams,
          response: { 204: NoBody, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request, reply) => {
        await service.remove(request.user, request.params.id);
        return reply.status(204).send();
      },
    );
  };
}
