import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../client';
import type { AssistantAnswer, AssistantStoredMessage, AssistantThread } from '../types';

export const ASSISTANT_KEY = ['assistant'] as const;

const listKey = (petId?: string) => [...ASSISTANT_KEY, 'list', petId ?? 'all'] as const;
const threadKey = (id: string) => [...ASSISTANT_KEY, 'thread', id] as const;

export type ChatMessage =
  { id: string; role: 'user'; text: string } | { id: string; role: 'assistant'; reply: AssistantAnswer };

export function toChatMessage(message: AssistantStoredMessage): ChatMessage {
  if (message.role === 'user') return { id: message.id, role: 'user', text: message.content };
  const reply: AssistantAnswer = { answer: message.content, citations: message.citations };
  if (message.suggestedAppointment) reply.suggestedAppointment = message.suggestedAppointment;
  return { id: message.id, role: 'assistant', reply };
}

export function useAssistantConversations(petId: string | undefined) {
  return useQuery({
    queryKey: listKey(petId),
    enabled: petId !== undefined,
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/assistant/conversations', {
          params: { query: petId ? { petId } : {} },
        }),
      ),
  });
}

export function useAssistantConversation(id: string | undefined) {
  return useQuery({
    queryKey: threadKey(id ?? ''),
    enabled: id !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/assistant/conversations/{id}', { params: { path: { id: id ?? '' } } })),
  });
}

export type AskInput = { petId: string; question: string; conversationId?: string | undefined };

export function useAskAssistant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: AskInput) =>
      unwrap(
        await api.POST('/api/v1/pets/{id}/assistant', {
          params: { path: { id: input.petId } },
          body: input.conversationId
            ? { question: input.question, conversationId: input.conversationId }
            : { question: input.question },
        }),
      ),
    onSuccess: async (reply, input) => {
      const at = new Date().toISOString();
      const answer: AssistantStoredMessage = {
        id: `${at}-answer`,
        role: 'assistant',
        content: reply.answer,
        citations: reply.citations,
        createdAt: at,
      };
      if (reply.suggestedAppointment) answer.suggestedAppointment = reply.suggestedAppointment;
      queryClient.setQueryData<AssistantThread>(threadKey(reply.conversationId), (current) => {
        const messages: AssistantStoredMessage[] = [
          ...(current?.messages ?? []),
          { id: `${at}-question`, role: 'user', content: input.question, citations: [], createdAt: at },
          answer,
        ];
        return {
          conversation: {
            id: reply.conversationId,
            petId: input.petId,
            title: reply.title,
            messageCount: messages.length,
            createdAt: current?.conversation.createdAt ?? at,
            updatedAt: at,
          },
          messages,
        };
      });
      await queryClient.invalidateQueries({ queryKey: [...ASSISTANT_KEY, 'list'] });
    },
  });
}

export function useDeleteAssistantConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE('/api/v1/assistant/conversations/{id}', { params: { path: { id } } });
      if (!result.response.ok) unwrap(result);
    },
    onSuccess: async (_, id) => {
      queryClient.removeQueries({ queryKey: threadKey(id) });
      await queryClient.invalidateQueries({ queryKey: [...ASSISTANT_KEY, 'list'] });
    },
  });
}
