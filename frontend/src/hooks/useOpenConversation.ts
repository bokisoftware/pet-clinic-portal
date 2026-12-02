import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getConversationOptions,
  getUnreadConversationCountQueryKey,
  listConversationsQueryKey,
  markConversationReadMutation,
} from '../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH } from '../api/queryClient';

export function useOpenConversation(id: string | undefined) {
  const queryClient = useQueryClient();
  const detail = useQuery({
    ...getConversationOptions({ path: { id: id ?? '' } }),
    enabled: id !== undefined,
  });
  const { mutate: markRead } = useMutation({
    ...markConversationReadMutation(),
    meta: NO_REFRESH,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: getUnreadConversationCountQueryKey() }),
        queryClient.invalidateQueries({ queryKey: listConversationsQueryKey() }),
      ]),
  });
  const unread = detail.data?.conversation.unread ?? false;

  useEffect(() => {
    if (id && unread) markRead({ path: { id } });
  }, [id, unread, markRead]);

  return detail;
}
