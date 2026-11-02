import type { MultipartFile } from '@fastify/multipart';
import { Type } from '@sinclair/typebox';
import { DateTimeOut, Id, Nullable } from './common.schema.js';

const ConversationStatusSchema = Type.Union([Type.Literal('open'), Type.Literal('closed')]);

export const ConversationTriageSchema = Type.Object(
  {
    urgency: Type.Union([Type.Literal('routine'), Type.Literal('soon'), Type.Literal('urgent')]),
    reason: Type.String(),
    suggestedAction: Type.Union([Type.Literal('reply'), Type.Literal('book'), Type.Literal('call')]),
  },
  {
    $id: 'ConversationTriage',
    description: "Clinic staff only: the model's urgency read of the latest owner message",
  },
);

export const ConversationResponse = Type.Object(
  {
    id: Id,
    subject: Type.String(),
    status: ConversationStatusSchema,
    owner: Type.Object({ id: Id, displayName: Type.String() }),
    pet: Nullable(Type.Object({ id: Id, name: Type.String() })),
    assignedVet: Nullable(Type.Object({ id: Id, displayName: Type.String() })),
    lastMessageAt: DateTimeOut,
    lastMessagePreview: Type.String(),
    lastMessageFromClinic: Type.Boolean(),
    unread: Type.Boolean(),
    triage: Type.Optional(Nullable(ConversationTriageSchema)),
  },
  { $id: 'Conversation' },
);

export const MessageResponse = Type.Object(
  {
    id: Id,
    body: Type.String(),
    createdAt: DateTimeOut,
    author: Type.Object({ id: Id, displayName: Type.String(), fromClinic: Type.Boolean() }),
    attachment: Nullable(Type.Object({ id: Id, width: Type.Integer(), height: Type.Integer() })),
  },
  { $id: 'Message' },
);

export const ConversationListResponse = Type.Array(ConversationResponse);
export const MessageListResponse = Type.Array(MessageResponse);

export const ImageUploadBody = Type.Object({
  file: Type.Unsafe<MultipartFile>({ isFile: true }),
});

export const AttachmentParams = Type.Object({ id: Id, attachmentId: Id });

export const AttachmentResponse = {
  content: { 'image/webp': { schema: Type.Unsafe<Buffer>({ type: 'string', format: 'binary' }) } },
};

export const ConversationDetailResponse = Type.Object({
  otherReadAt: Nullable(DateTimeOut),
  conversation: ConversationResponse,
  messages: MessageListResponse,
});

export const ConversationsQuery = Type.Object({
  status: Type.Optional(ConversationStatusSchema),
  mine: Type.Optional(Type.Boolean()),
  unread: Type.Optional(Type.Boolean()),
});

export const StartConversationBody = Type.Object({
  subject: Type.String({ minLength: 1, maxLength: 160 }),
  body: Type.String({ minLength: 1, maxLength: 5000 }),
  petId: Type.Optional(Id),
  ownerId: Type.Optional(Id),
});

export const ReplyBody = Type.Object({ body: Type.String({ minLength: 1, maxLength: 5000 }) });

export const UpdateConversationBody = Type.Object(
  {
    status: Type.Optional(ConversationStatusSchema),
    assignedVetUserId: Type.Optional(Nullable(Id)),
  },
  { minProperties: 1 },
);

export const UnreadCountResponse = Type.Object({ count: Type.Integer() });
export const DraftReplyResponse = Type.Object({ draft: Type.String() });
export const QuickRepliesResponse = Type.Object({
  suggestions: Type.Array(Type.String({ maxLength: 80 }), { maxItems: 3 }),
});
