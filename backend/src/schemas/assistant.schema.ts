import { Type } from '@sinclair/typebox';
import { DateTimeOut, Id } from './common.schema.js';

export const AskBody = Type.Object({
  question: Type.String({ minLength: 1, maxLength: 1000, pattern: '\\S' }),
  conversationId: Type.Optional(Id),
});

export const CitationSchema = Type.Object(
  { recordId: Type.Optional(Id), articleId: Type.Optional(Id), label: Type.String() },
  { $id: 'Citation' },
);

const SuggestedAppointmentSchema = Type.Object({
  urgency: Type.Union([Type.Literal('routine'), Type.Literal('soon'), Type.Literal('urgent')]),
  durationMinutes: Type.Integer(),
});

export const AskResponse = Type.Object({
  conversationId: Id,
  title: Type.String(),
  answer: Type.String(),
  citations: Type.Array(CitationSchema),
  suggestedAppointment: Type.Optional(SuggestedAppointmentSchema),
});

export const AssistantConversationSchema = Type.Object(
  {
    id: Id,
    petId: Id,
    title: Type.String(),
    messageCount: Type.Integer(),
    createdAt: DateTimeOut,
    updatedAt: DateTimeOut,
  },
  { $id: 'AssistantConversation' },
);

export const AssistantMessageSchema = Type.Object(
  {
    id: Id,
    role: Type.Union([Type.Literal('user'), Type.Literal('assistant')]),
    content: Type.String(),
    citations: Type.Array(CitationSchema),
    suggestedAppointment: Type.Optional(SuggestedAppointmentSchema),
    createdAt: DateTimeOut,
  },
  { $id: 'AssistantMessage' },
);

export const AssistantConversationListResponse = Type.Array(AssistantConversationSchema);

export const AssistantThreadResponse = Type.Object({
  conversation: AssistantConversationSchema,
  messages: Type.Array(AssistantMessageSchema),
});

export const AssistantConversationsQuery = Type.Object({ petId: Type.Optional(Id) });
