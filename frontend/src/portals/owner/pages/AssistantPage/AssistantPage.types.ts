import type { AssistantAnswer, AssistantThread, Pet } from '../../../../api/generated';

export type ChatReply = Pick<AssistantAnswer, 'answer' | 'citations' | 'suggestedAppointment'>;

export type ChatMessage =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: ChatReply };

export type ChatScope = {
  clinicSlug: string;
  conversationId: string | undefined;
  chosen: Pet | undefined;
  thread: AssistantThread | undefined;
};
