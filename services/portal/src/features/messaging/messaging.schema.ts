import type { MultipartFile } from '@fastify/multipart';
import { Type } from '@sinclair/typebox';
import { DateTimeOut, Id, Nullable, StringEnum } from '../../common/schema.js';
import { CONVERSATION_STATUSES } from '../../common/vocabulary.js';
import { ConversationTriage } from '../../common/triage.js';

const ConversationStatusSchema = StringEnum(CONVERSATION_STATUSES, { title: 'ConversationStatus' });

export const ConversationTriageSchema = ConversationTriage;

export const ConversationResponse = Type.Object(
  {
    id: Id,
    subject: Type.String(),
    status: ConversationStatusSchema,
    owner: Type.Object({ id: Id, displayName: Type.String() }, { title: 'PersonRef' }),
    pet: Nullable(Type.Object({ id: Id, name: Type.String() }, { title: 'PetRef' })),
    assignedVet: Nullable(Type.Object({ id: Id, displayName: Type.String() }, { title: 'PersonRef' })),
    lastMessageAt: DateTimeOut,
    lastMessagePreview: Type.String(),
    lastMessageFromClinic: Type.Boolean(),
    unread: Type.Boolean(),
    triage: Type.Optional(Nullable(ConversationTriageSchema)),
  },
  { title: 'Conversation' },
);

export const MessageResponse = Type.Object(
  {
    id: Id,
    body: Type.String(),
    createdAt: DateTimeOut,
    author: Type.Object(
      { id: Id, displayName: Type.String(), fromClinic: Type.Boolean() },
      { title: 'MessageAuthor' },
    ),
    attachment: Nullable(
      Type.Object({ id: Id, width: Type.Integer(), height: Type.Integer() }, { title: 'MessageAttachment' }),
    ),
    editedAt: Nullable(DateTimeOut),
    deleted: Type.Boolean(),
    editableUntil: DateTimeOut,
  },
  { title: 'Message' },
);

export const ConversationListResponse = Type.Array(ConversationResponse);
export const MessageListResponse = Type.Array(MessageResponse);

export const ImageUploadBody = Type.Object(
  { file: Type.Unsafe<MultipartFile>({ isFile: true }) },
  { title: 'FileUpload' },
);

export const MessageParams = Type.Object({ id: Id, messageId: Id });
export const EditMessageBody = Type.Object(
  { body: Type.String({ minLength: 1, maxLength: 5000 }) },
  { title: 'EditMessageBody' },
);

export const AttachmentParams = Type.Object({ id: Id, attachmentId: Id });

export const AttachmentResponse = {
  content: { 'image/webp': { schema: Type.Unsafe<Buffer>({ type: 'string', format: 'binary' }) } },
};

export const ConversationDetailResponse = Type.Object(
  {
    otherReadAt: Nullable(DateTimeOut),
    otherDeliveredAt: Nullable(DateTimeOut),
    conversation: ConversationResponse,
    messages: MessageListResponse,
  },
  { title: 'ConversationDetail' },
);

export const ConversationsQuery = Type.Object({
  status: Type.Optional(ConversationStatusSchema),
  mine: Type.Optional(Type.Boolean()),
  unread: Type.Optional(Type.Boolean()),
});

export const StartConversationBody = Type.Object(
  {
    subject: Type.String({ minLength: 1, maxLength: 160 }),
    body: Type.String({ minLength: 1, maxLength: 5000 }),
    petId: Type.Optional(Id),
    ownerId: Type.Optional(Id),
  },
  { title: 'StartConversationBody' },
);

export const ReplyBody = Type.Object(
  { body: Type.String({ minLength: 1, maxLength: 5000 }) },
  { title: 'SendMessageBody' },
);

export const UpdateConversationBody = Type.Object(
  {
    status: Type.Optional(ConversationStatusSchema),
    assignedVetUserId: Type.Optional(Nullable(Id)),
  },
  { minProperties: 1, title: 'UpdateConversationBody' },
);

export const UnreadCountResponse = Type.Object(
  { count: Type.Integer() },
  { title: 'UnreadConversationCount' },
);
export const DraftReplyResponse = Type.Object({ draft: Type.String() }, { title: 'ReplyDraft' });
export const QuickRepliesResponse = Type.Object(
  {
    suggestions: Type.Array(Type.String({ maxLength: 80 }), { maxItems: 3 }),
  },
  { title: 'QuickReplies' },
);
