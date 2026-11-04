import { useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  getConversationOptions,
  markConversationReadMutation,
  sendImageMutation,
  sendMessageMutation,
} from '../api/generated/portal/@tanstack/react-query.gen';

export function useOpenConversation(id: string | undefined) {
  const path = { id: id ?? '' };
  const detail = useQuery({ ...getConversationOptions({ path }), enabled: id !== undefined });
  const reply = useMutation(sendMessageMutation());
  const photo = useMutation(sendImageMutation());
  const { mutate: markRead } = useMutation(markConversationReadMutation());
  const unread = detail.data?.conversation.unread ?? false;

  useEffect(() => {
    if (id && unread) markRead({ path: { id } });
  }, [id, unread, markRead]);

  async function send(body: string): Promise<void> {
    await reply.mutateAsync({ path, body: { body } });
  }

  async function sendPhoto(file: File): Promise<void> {
    await photo.mutateAsync({ path, body: { file } });
  }

  return { detail, send, sendPhoto };
}
