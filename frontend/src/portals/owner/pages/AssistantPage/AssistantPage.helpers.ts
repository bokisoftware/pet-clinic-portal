import type { AssistantAnswer, AssistantMessage, AssistantThread } from '../../../../api/generated';
import type { BookingSearch } from '../../../../app/paths.types';
import type { ChatReply, ChatMessage } from './AssistantPage.types';

export function toChatMessage(message: AssistantMessage): ChatMessage {
  if (message.role === 'user') return { id: message.id, role: 'user', text: message.content };
  const reply: ChatReply = { answer: message.content, citations: message.citations };
  if (message.suggestedAppointment) reply.suggestedAppointment = message.suggestedAppointment;
  return { id: message.id, role: 'assistant', reply };
}

export function threadAfterAnswer(
  current: AssistantThread | undefined,
  petId: string | null,
  question: string,
  reply: AssistantAnswer,
): AssistantThread {
  const at = new Date().toISOString();
  const answer: AssistantMessage = {
    id: `${at}-answer`,
    role: 'assistant',
    content: reply.answer,
    citations: reply.citations,
    createdAt: at,
  };
  if (reply.suggestedAppointment) answer.suggestedAppointment = reply.suggestedAppointment;
  const messages: AssistantMessage[] = [
    ...(current?.messages ?? []),
    { id: `${at}-question`, role: 'user', content: question, citations: [], createdAt: at },
    answer,
  ];
  return {
    conversation: {
      id: reply.conversationId,
      petId,
      title: reply.title,
      messageCount: messages.length,
      createdAt: current?.conversation.createdAt ?? at,
      updatedAt: at,
    },
    messages,
  };
}

export function chatKey(conversationId: string | undefined, petId: string | null | undefined): string {
  return conversationId ?? `new:${petId ?? 'general'}`;
}

export function bookingFor(petId: string | undefined, reply: ChatReply): BookingSearch {
  const duration = reply.suggestedAppointment?.durationMinutes;
  return { ...(petId ? { petId } : {}), ...(duration ? { duration } : {}) };
}
