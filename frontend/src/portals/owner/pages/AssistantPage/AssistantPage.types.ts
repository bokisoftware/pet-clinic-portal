import type { AssistantAnswer } from '../../../../api/generated';

export type ChatReply = Pick<AssistantAnswer, 'answer' | 'citations' | 'suggestedAppointment'>;

export type ChatMessage =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: ChatReply };

export type Pending = { key: string; question: string };

export type Failure = { key: string; question: string; message: string };
