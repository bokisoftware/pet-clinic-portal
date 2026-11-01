import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { requireRole } from '../common/auth.js'
import { errorResponses, IdParams } from '../schemas/common.schema.js'
import {
  ConversationDetailResponse,
  ConversationListResponse,
  ConversationResponse,
  ConversationsQuery,
  DraftReplyResponse,
  MessageListResponse,
  ReplyBody,
  StartConversationBody,
  UnreadCountResponse,
  UpdateConversationBody,
} from '../schemas/messaging.schema.js'
import type { ConversationView, MessageView, MessagingService } from '../services/messaging.service.js'

const participants = { preHandler: requireRole('owner', 'vet'), security: [{ bearerAuth: [] }] }
const staff = { preHandler: requireRole('vet'), security: [{ bearerAuth: [] }] }

function toConversation(row: ConversationView) {
  const c = row.conversation
  return {
    id: c.id,
    subject: c.subject,
    status: c.status,
    owner: { id: c.ownerId, displayName: row.ownerDisplayName },
    pet: c.petId && row.petName ? { id: c.petId, name: row.petName } : null,
    assignedVet:
      c.assignedVetUserId && row.assignedVetName
        ? { id: c.assignedVetUserId, displayName: row.assignedVetName }
        : null,
    lastMessageAt: c.lastMessageAt,
    lastMessagePreview: row.lastMessageBody.slice(0, 200),
    lastMessageFromClinic:
      row.lastMessageAuthorUserId !== null && row.lastMessageAuthorUserId !== row.ownerUserId,
    unread: row.unread,
  }
}

function toMessage(row: MessageView) {
  return {
    id: row.message.id,
    body: row.message.body,
    createdAt: row.message.createdAt,
    author: {
      id: row.message.authorUserId,
      displayName: row.authorDisplayName,
      fromClinic: row.authorRole !== 'owner',
    },
  }
}

export function conversationsController(service: MessagingService): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: participants.preHandler,
        schema: {
          tags: ['messages'],
          summary: "Conversations (owner: own; vet: the clinic's inbox, ?mine for assigned to me)",
          security: participants.security,
          querystring: ConversationsQuery,
          response: { 200: ConversationListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => (await service.list(request.user, request.query)).map(toConversation),
    )

    app.get(
      '/unread-count',
      {
        preHandler: participants.preHandler,
        schema: {
          tags: ['messages'],
          summary: 'How many conversations have messages I have not read',
          security: participants.security,
          response: { 200: UnreadCountResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => ({ count: await service.unreadCount(request.user) }),
    )

    app.post(
      '',
      {
        preHandler: participants.preHandler,
        schema: {
          tags: ['messages'],
          summary: 'Start a conversation (owner: with the clinic; vet: with a client, ownerId required)',
          security: participants.security,
          body: StartConversationBody,
          response: { 201: ConversationDetailResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request, reply) => {
        const detail = await service.start(request.user, request.body)
        return reply.status(201).send({
          conversation: toConversation(detail.conversation),
          messages: detail.messages.map(toMessage),
        })
      },
    )

    app.get(
      '/:id',
      {
        preHandler: participants.preHandler,
        schema: {
          tags: ['messages'],
          summary: 'One conversation with its messages',
          security: participants.security,
          params: IdParams,
          response: { 200: ConversationDetailResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        const detail = await service.get(request.user, request.params.id)
        return { conversation: toConversation(detail.conversation), messages: detail.messages.map(toMessage) }
      },
    )

    app.post(
      '/:id/messages',
      {
        preHandler: participants.preHandler,
        schema: {
          tags: ['messages'],
          summary: 'Reply in a conversation; a closed conversation opens again',
          security: participants.security,
          params: IdParams,
          body: ReplyBody,
          response: { 201: MessageListResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request, reply) =>
        reply
          .status(201)
          .send((await service.reply(request.user, request.params.id, request.body.body)).map(toMessage)),
    )

    app.post(
      '/:id/read',
      {
        preHandler: participants.preHandler,
        schema: {
          tags: ['messages'],
          summary: 'Mark a conversation read up to now',
          security: participants.security,
          params: IdParams,
          response: { 200: UnreadCountResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        await service.markRead(request.user, request.params.id)
        return { count: await service.unreadCount(request.user) }
      },
    )

    app.patch(
      '/:id',
      {
        preHandler: staff.preHandler,
        schema: {
          tags: ['messages'],
          summary: 'Close, reopen or assign a conversation (clinic staff)',
          security: staff.security,
          params: IdParams,
          body: UpdateConversationBody,
          response: { 200: ConversationResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) => toConversation(await service.update(request.user, request.params.id, request.body)),
    )

    app.post(
      '/:id/draft-reply',
      {
        preHandler: staff.preHandler,
        schema: {
          tags: ['messages'],
          summary:
            "Draft a reply with the local model from the thread and the pet's records; nothing is sent",
          security: staff.security,
          params: IdParams,
          response: { 200: DraftReplyResponse, ...errorResponses(401, 403, 404, 502) },
        },
      },
      async (request) => ({ draft: await service.draftReply(request.user, request.params.id) }),
    )
  }
}
