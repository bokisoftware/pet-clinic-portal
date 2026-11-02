import { useEffect } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { socket } from '../../realtime/socket';
import { api, unwrap } from '../client';
import type { StartConversationInput } from '../types';

export const CONVERSATIONS_KEY = ['conversations'] as const;

export type InboxFilters = { status?: 'open' | 'closed'; mine?: boolean; unread?: boolean };

export function useConversations(filters: InboxFilters = {}) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, 'list', filters],
    placeholderData: keepPreviousData,
    queryFn: async () => unwrap(await api.GET('/api/v1/conversations', { params: { query: filters } })),
  });
}

export function useConversation(id: string | undefined) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, 'detail', id],
    enabled: id !== undefined,
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/conversations/{id}', { params: { path: { id: id ?? '' } } })),
  });
}

export function useUnreadConversations(enabled = true) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, 'unread'],
    enabled,
    queryFn: async () => unwrap(await api.GET('/api/v1/conversations/unread-count')),
  });
}

export function useConversationUpdates(enabled = true) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const onMessage = () => void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    socket.on('message:new', onMessage);
    return () => {
      socket.off('message:new', onMessage);
    };
  }, [enabled, queryClient]);
}

function useConversationMutation<TVars, TResult>(mutationFn: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY }),
  });
}

export function useStartConversation() {
  return useConversationMutation(async (body: StartConversationInput) =>
    unwrap(await api.POST('/api/v1/conversations', { body })),
  );
}

export function useReply(id: string) {
  return useConversationMutation(async (body: string) =>
    unwrap(
      await api.POST('/api/v1/conversations/{id}/messages', { params: { path: { id } }, body: { body } }),
    ),
  );
}

export function useMarkConversationRead() {
  return useConversationMutation(async (id: string) =>
    unwrap(await api.POST('/api/v1/conversations/{id}/read', { params: { path: { id } } })),
  );
}

export function useUpdateConversation(id: string) {
  return useConversationMutation(
    async (body: { status?: 'open' | 'closed'; assignedVetUserId?: string | null }) =>
      unwrap(await api.PATCH('/api/v1/conversations/{id}', { params: { path: { id } }, body })),
  );
}

export function useQuickReplies(conversationId: string, lastMessageId: string | undefined) {
  return useQuery({
    queryKey: ['quick-replies', conversationId, lastMessageId],
    enabled: lastMessageId !== undefined,
    staleTime: Infinity,
    retry: false,
    queryFn: async () =>
      unwrap(
        await api.POST('/api/v1/conversations/{id}/quick-replies', {
          params: { path: { id: conversationId } },
        }),
      ).suggestions,
  });
}

export async function draftReplyRequest(id: string): Promise<string> {
  return unwrap(await api.POST('/api/v1/conversations/{id}/draft-reply', { params: { path: { id } } })).draft;
}

export function useSendPhoto(id: string) {
  return useConversationMutation(async (file: File) =>
    unwrap(
      await api.POST('/api/v1/conversations/{id}/images', {
        params: { path: { id } },
        body: { file: file.name },
        bodySerializer: () => {
          const form = new FormData();
          form.append('file', file, file.name);
          return form;
        },
      }),
    ),
  );
}

export function useAttachmentUrl(conversationId: string, attachmentId: string) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, conversationId, 'attachments', attachmentId],
    staleTime: Infinity,
    queryFn: async () =>
      URL.createObjectURL(
        unwrap(
          await api.GET('/api/v1/conversations/{id}/attachments/{attachmentId}', {
            params: { path: { id: conversationId, attachmentId } },
            parseAs: 'blob',
          }),
        ),
      ),
  });
}

export function useOpenConversation(id: string | undefined) {
  const detail = useConversation(id);
  const reply = useReply(id ?? '');
  const photo = useSendPhoto(id ?? '');
  const { mutate: markRead } = useMarkConversationRead();
  const unread = detail.data?.conversation.unread ?? false;

  useEffect(() => {
    if (id && unread) markRead(id);
  }, [id, unread, markRead]);

  async function send(body: string): Promise<void> {
    await reply.mutateAsync(body);
  }

  async function sendPhoto(file: File): Promise<void> {
    await photo.mutateAsync(file);
  }

  return { detail, send, sendPhoto };
}
