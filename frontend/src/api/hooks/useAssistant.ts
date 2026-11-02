import { useMutation } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { AssistantReply } from '../types';

export type ChatMessage =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; reply: AssistantReply; question: string };

export type ConversationTurn = { question: string; answer: string };

export const HISTORY_TURNS = 4;

export function conversationHistory(messages: ChatMessage[]): ConversationTurn[] {
  return messages
    .flatMap((message) =>
      message.role === 'assistant' ? [{ question: message.question, answer: message.reply.answer }] : [],
    )
    .slice(-HISTORY_TURNS);
}

export function useAskAssistant() {
  return useMutation({
    mutationFn: async (input: { petId: string; question: string; history: ConversationTurn[] }) =>
      unwrap(
        await api.POST('/api/v1/pets/{id}/assistant', {
          params: { path: { id: input.petId } },
          body: { question: input.question, history: input.history },
        }),
      ),
  });
}
