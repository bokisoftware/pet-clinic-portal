import { Type } from '@sinclair/typebox';
import { UrgencySchema } from '../appointments/appointments.schema.js';
import { DateTimeOut, Id, Nullable, StringEnum } from '../../common/schema.js';
import { ASSISTANT_MESSAGE_ROLES } from '../../common/vocabulary.js';

export const AskBody = Type.Object(
  {
    question: Type.String({ minLength: 1, maxLength: 1000, pattern: '\\S' }),
    conversationId: Type.Optional(Id),
  },
  { title: 'AskAssistantBody' },
);

export const CitationSchema = Type.Object(
  { recordId: Type.Optional(Id), articleId: Type.Optional(Id), label: Type.String() },
  { title: 'Citation' },
);

const SuggestedAppointmentSchema = Type.Object(
  {
    urgency: UrgencySchema,
    durationMinutes: Type.Integer(),
  },
  { title: 'SuggestedAppointment' },
);

export const AskResponse = Type.Object(
  {
    conversationId: Id,
    title: Type.String(),
    answer: Type.String(),
    citations: Type.Array(CitationSchema),
    suggestedAppointment: Type.Optional(SuggestedAppointmentSchema),
  },
  { title: 'AssistantAnswer' },
);

export const AssistantConversationSchema = Type.Object(
  {
    id: Id,
    petId: Nullable(Id),
    title: Type.String(),
    messageCount: Type.Integer(),
    createdAt: DateTimeOut,
    updatedAt: DateTimeOut,
  },
  { title: 'AssistantConversation' },
);

export const AssistantMessageSchema = Type.Object(
  {
    id: Id,
    role: StringEnum(ASSISTANT_MESSAGE_ROLES, { title: 'AssistantMessageRole' }),
    content: Type.String(),
    citations: Type.Array(CitationSchema),
    suggestedAppointment: Type.Optional(SuggestedAppointmentSchema),
    createdAt: DateTimeOut,
  },
  { title: 'AssistantMessage' },
);

export const AssistantConversationListResponse = Type.Array(AssistantConversationSchema);

export const AssistantThreadResponse = Type.Object(
  {
    conversation: AssistantConversationSchema,
    messages: Type.Array(AssistantMessageSchema),
  },
  { title: 'AssistantThread' },
);

export const AssistantConversationsQuery = Type.Object({ petId: Type.Optional(Id) });
