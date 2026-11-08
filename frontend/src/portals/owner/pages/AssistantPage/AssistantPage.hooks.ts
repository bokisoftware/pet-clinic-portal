import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import type { AssistantConversation, AssistantThread } from '../../../../api/generated';
import {
  listPetsOptions,
  getAssistantConversationOptions,
  listAssistantConversationsOptions,
  askAssistantMutation,
  deleteAssistantConversationMutation,
  getAssistantConversationQueryKey,
  listAssistantConversationsQueryKey,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { errorMessage } from '../../../../api/problems';
import { NO_REFRESH, refreshServerData } from '../../../../api/queryClient';
import { ownerPath } from '../../../../app/paths';
import { toUuid } from '../../../../lib/ids';
import { markScenarioStep } from '../../../../lib/scenarios';
import { chatKey, threadAfterAnswer, toChatMessage } from './AssistantPage.helpers';
import type { ChatMessage, ChatScope } from './AssistantPage.types';

export function useAsk({ clinicSlug, conversationId, chosen, thread }: ChatScope) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ask = useMutation({
    ...askAssistantMutation(),
    meta: NO_REFRESH,
    onSuccess: (reply, { path, body }) => {
      queryClient.setQueryData(
        getAssistantConversationQueryKey({ path: { id: reply.conversationId } }),
        (current: AssistantThread | undefined) => threadAfterAnswer(current, path.id, body.question, reply),
      );
      return queryClient.invalidateQueries({ queryKey: listAssistantConversationsQueryKey() });
    },
  });
  const key = chatKey(conversationId, chosen?.id);
  const asked = ask.variables;
  const askedHere = asked !== undefined && chatKey(asked.body.conversationId, asked.path.id) === key;
  const unanswered = askedHere && (ask.isPending || ask.isError) ? asked.body.question : null;
  const stored: ChatMessage[] = conversationId ? (thread?.messages ?? []).map(toChatMessage) : [];
  const messages: ChatMessage[] = unanswered
    ? [...stored, { id: 'unanswered', role: 'user', text: unanswered }]
    : stored;

  function onAsk(question: string) {
    if (!chosen) return;
    ask.mutate(
      { path: { id: chosen.id }, body: conversationId ? { question, conversationId } : { question } },
      {
        onSuccess: (reply) => {
          markScenarioStep('assistant.asked');
          if (!conversationId)
            void navigate(ownerPath.chat(clinicSlug, reply.conversationId), { replace: true });
        },
      },
    );
  }

  return {
    key,
    onAsk,
    asking: ask.isPending,
    busy: ask.isPending && askedHere,
    error:
      askedHere && ask.isError ? errorMessage(ask.error, 'The assistant is unavailable. Try again.') : null,
    messages,
  };
}

export function useChatRemoval(clinicSlug: string, conversationId: string | undefined) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = useMutation({ ...deleteAssistantConversationMutation(), meta: NO_REFRESH });
  const [deleting, setDeleting] = useState<AssistantConversation | null>(null);

  function close() {
    setDeleting(null);
    remove.reset();
  }

  function confirm() {
    if (!deleting) return;
    const removed = deleting;
    remove.mutate(
      { path: { id: removed.id } },
      {
        onSuccess: () => {
          const removedKey = getAssistantConversationQueryKey({ path: { id: removed.id } });
          const stillOnScreen = removed.id === conversationId;
          if (stillOnScreen) void navigate(ownerPath.assistant(clinicSlug, removed.petId), { replace: true });
          else queryClient.removeQueries({ queryKey: removedKey });
          void refreshServerData(queryClient, [removedKey]);
          close();
        },
      },
    );
  }

  return { deleting, setDeleting, close, confirm, pending: remove.isPending, error: remove.error };
}

export function useAssistantScope(rawConversationId: string | undefined) {
  const [search] = useSearchParams();
  const conversationId = rawConversationId ? toUuid(rawConversationId) : undefined;
  const pets = useQuery(listPetsOptions());
  const thread = useQuery({
    ...getAssistantConversationOptions({ path: { id: conversationId ?? '' } }),
    enabled: conversationId !== undefined,
  });
  const petId = thread.data?.conversation.petId ?? toUuid(search.get('petId') ?? '');
  const chosen = pets.data?.find((pet) => pet.id === petId) ?? pets.data?.[0];
  const history = useQuery({
    ...listAssistantConversationsOptions({ query: { petId: chosen?.id ?? '' } }),
    enabled: chosen !== undefined,
  });
  return {
    conversationId,
    pets,
    thread,
    chosen,
    history,
    threadFailed: conversationId !== undefined && thread.isError,
    threadLoading: conversationId !== undefined && thread.isPending,
  };
}
