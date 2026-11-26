import type { AssistantAnswer, AssistantThread, Pet } from '../../../../api/generated';

export type ChatReply = Pick<AssistantAnswer, 'answer' | 'citations' | 'suggestedAppointment'>;

export type ChatMessage =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: ChatReply };

export type Asked = { petId: string | null; body: { question: string; conversationId?: string } };

export type ChatScope = {
  clinicSlug: string;
  conversationId: string | undefined;
  chosen: Pet | null;
  thread: AssistantThread | undefined;
};
