import type { UploadScanner } from '../../common/http/upload-scan.js';
import '../../common/ai/features.js';
import type { Static } from '@sinclair/typebox';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type { Actor } from '../../common/auth/actor.js';
import { requireRole } from '../../common/auth/auth.js';
import { readUpload } from '../../common/http/upload.js';
import { errorResponses, IdParams, secured } from '../../common/schema.js';
import type { MessageResponse } from './messaging.schema.js';
import {
  AttachmentParams,
  AttachmentResponse,
  EditMessageBody,
  MessageParams,
  ConversationDetailResponse,
  ConversationListResponse,
  ConversationResponse,
  ConversationsQuery,
  DraftReplyResponse,
  ImageUploadBody,
  MessageListResponse,
  QuickRepliesResponse,
  ReplyBody,
  StartConversationBody,
  UnreadCountResponse,
  UpdateConversationBody,
} from './messaging.schema.js';
import { MESSAGE_EDIT_WINDOW_MS } from './messaging.service.js';
import type {
  ConversationDetail,
  ConversationView,
  MessageView,
  MessagingService,
} from './messaging.service.js';

const LIST_PREVIEW_CHARS = 200;

function toConversation(row: ConversationView, viewer: Actor): Static<typeof ConversationResponse> {
  const conversation = row.conversation;
  return {
    id: conversation.id,
    subject: conversation.subject,
    status: conversation.status,
    owner: { id: conversation.ownerId, displayName: row.ownerDisplayName },
    pet: conversation.petId && row.petName ? { id: conversation.petId, name: row.petName } : null,
    assignedVet:
      conversation.assignedVetUserId && row.assignedVetName
        ? { id: conversation.assignedVetUserId, displayName: row.assignedVetName }
        : null,
    lastMessageAt: conversation.lastMessageAt,
    lastMessagePreview: row.lastMessageBody.slice(0, LIST_PREVIEW_CHARS),
    lastMessageFromClinic:
      row.lastMessageAuthorUserId !== null && row.lastMessageAuthorUserId !== row.ownerUserId,
    unread: row.unread,
    ...(viewer.role === 'vet' ? { triage: conversation.triage ?? null } : {}),
  };
}

function toMessage(row: MessageView): Static<typeof MessageResponse> {
  return {
    id: row.message.id,
    body: row.message.body,
    createdAt: row.message.createdAt,
    author: {
      id: row.message.authorUserId,
      displayName: row.authorDisplayName,
      fromClinic: row.authorRole !== 'owner',
    },
    attachment: row.message.deletedAt ? null : row.attachment,
    editedAt: row.message.editedAt,
    deleted: row.message.deletedAt !== null,
    editableUntil: new Date(row.message.createdAt.getTime() + MESSAGE_EDIT_WINDOW_MS),
  };
}

function toDetail(detail: ConversationDetail, viewer: Actor): Static<typeof ConversationDetailResponse> {
  return {
    conversation: toConversation(detail.conversation, viewer),
    messages: detail.messages.map(toMessage),
    otherReadAt: detail.otherReadAt,
    otherDeliveredAt: detail.otherDeliveredAt,
  };
}

export function conversationsController(
  service: MessagingService,
  scanner: UploadScanner,
): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'listConversations',
          tags: ['messages'],
          summary: "Conversations (owner: own; vet: the clinic's inbox, ?mine for assigned to me)",
          ...secured,
          querystring: ConversationsQuery,
          response: { 200: ConversationListResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) =>
        (await service.list(request.user, request.query)).map((row) => toConversation(row, request.user)),
    );

    app.get(
      '/unread-count',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'getUnreadConversationCount',
          tags: ['messages'],
          summary: 'How many conversations have messages I have not read',
          ...secured,
          response: { 200: UnreadCountResponse, ...errorResponses(401, 403) },
        },
      },
      async (request) => ({ count: await service.unreadCount(request.user) }),
    );

    app.post(
      '',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'startConversation',
          tags: ['messages'],
          summary: 'Start a conversation (owner: with the clinic; vet: with a client, ownerId required)',
          ...secured,
          body: StartConversationBody,
          response: { 201: ConversationDetailResponse, ...errorResponses(400, 401, 403) },
        },
      },
      async (request, reply) => {
        const detail = await service.start(request.user, request.body);
        return reply.status(201).send(toDetail(detail, request.user));
      },
    );

    app.get(
      '/:id',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'getConversation',
          tags: ['messages'],
          summary: 'One conversation with its messages',
          ...secured,
          params: IdParams,
          response: { 200: ConversationDetailResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        return toDetail(await service.get(request.user, request.params.id), request.user);
      },
    );

    app.post(
      '/:id/messages',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'sendMessage',
          tags: ['messages'],
          summary: 'Reply in a conversation; a closed conversation opens again',
          ...secured,
          params: IdParams,
          body: ReplyBody,
          response: { 201: MessageListResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request, reply) =>
        reply
          .status(201)
          .send((await service.reply(request.user, request.params.id, request.body.body)).map(toMessage)),
    );

    app.post(
      '/:id/images',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'sendImage',
          tags: ['messages'],
          consumes: ['multipart/form-data'],
          summary:
            'Send a photo (multipart field `file`, JPEG, PNG, WebP or AVIF up to 5 MB, re-encoded without metadata)',
          ...secured,
          params: IdParams,
          body: ImageUploadBody,
          response: { 201: MessageListResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request, reply) => {
        const upload = await readUpload(request.body.file);
        await scanner.check(request.headers.authorization, upload.data);
        const messages = await service.sendImage(request.user, request.params.id, upload);
        return reply.status(201).send(messages.map(toMessage));
      },
    );

    app.get(
      '/:id/attachments/:attachmentId',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'getMessageAttachment',
          tags: ['messages'],
          summary: 'The image of a message',
          ...secured,
          params: AttachmentParams,
          response: { 200: AttachmentResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request, reply) => {
        const file = await service.attachment(request.user, request.params.id, request.params.attachmentId);
        return reply
          .header('Content-Type', file.contentType)
          .header('Content-Length', String(file.byteSize))
          .header('Cache-Control', 'private, max-age=3600')
          .send(file.data);
      },
    );

    app.patch(
      '/:id/messages/:messageId',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'editMessage',
          tags: ['messages'],
          summary: 'Edit my own message within 15 minutes of sending it',
          ...secured,
          params: MessageParams,
          body: EditMessageBody,
          response: { 200: ConversationDetailResponse, ...errorResponses(400, 401, 403, 404, 409) },
        },
      },
      async (request) => {
        const { id, messageId } = request.params;
        await service.editMessage(request.user, id, messageId, request.body.body);
        return toDetail(await service.get(request.user, id), request.user);
      },
    );

    app.delete(
      '/:id/messages/:messageId',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'deleteMessage',
          tags: ['messages'],
          summary: 'Delete my own message within 15 minutes of sending it; the thread keeps a placeholder',
          ...secured,
          params: MessageParams,
          response: { 200: ConversationDetailResponse, ...errorResponses(401, 403, 404, 409) },
        },
      },
      async (request) => {
        const { id, messageId } = request.params;
        await service.deleteMessage(request.user, id, messageId);
        return toDetail(await service.get(request.user, id), request.user);
      },
    );

    app.post(
      '/:id/read',
      {
        preHandler: requireRole('owner', 'vet'),
        schema: {
          operationId: 'markConversationRead',
          tags: ['messages'],
          summary: 'Mark a conversation read up to now',
          ...secured,
          params: IdParams,
          response: { 200: UnreadCountResponse, ...errorResponses(401, 403, 404) },
        },
      },
      async (request) => {
        await service.markRead(request.user, request.params.id);
        return { count: await service.unreadCount(request.user) };
      },
    );

    app.patch(
      '/:id',
      {
        preHandler: requireRole('vet'),
        schema: {
          operationId: 'updateConversation',
          tags: ['messages'],
          summary: 'Close, reopen or assign a conversation (clinic staff)',
          ...secured,
          params: IdParams,
          body: UpdateConversationBody,
          response: { 200: ConversationResponse, ...errorResponses(400, 401, 403, 404) },
        },
      },
      async (request) =>
        toConversation(await service.update(request.user, request.params.id, request.body), request.user),
    );

    app.post(
      '/:id/draft-reply',
      {
        preHandler: requireRole('vet'),
        config: { ai: 'reply_drafts' },
        schema: {
          operationId: 'draftConversationReply',
          tags: ['messages'],
          summary:
            "Draft a reply with the local model from the thread and the pet's records; nothing is sent",
          ...secured,
          params: IdParams,
          response: { 200: DraftReplyResponse, ...errorResponses(401, 403, 404, 502) },
        },
      },
      async (request) => ({ draft: await service.draftReply(request.user, request.params.id) }),
    );

    app.get(
      '/:id/quick-replies',
      {
        preHandler: requireRole('owner', 'vet'),
        config: { ai: { vet: 'reply_drafts', owner: 'quick_replies' } },
        schema: {
          operationId: 'suggestQuickReplies',
          tags: ['messages'],
          summary:
            'Up to three short replies the local model suggests for whoever is viewing the thread; nothing is sent',
          ...secured,
          params: IdParams,
          response: { 200: QuickRepliesResponse, ...errorResponses(401, 403, 404, 502) },
        },
      },
      async (request) => ({ suggestions: await service.quickReplies(request.user, request.params.id) }),
    );
  };
}
