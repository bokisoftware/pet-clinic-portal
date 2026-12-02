import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type NotificationPage, type UnreadNotificationCount } from '../api/generated';
import {
  getUnreadNotificationCountOptions,
  getUnreadNotificationCountQueryKey,
  listNotificationsOptions,
  listNotificationsQueryKey,
  markAllNotificationsReadMutation,
  markNotificationReadMutation,
} from '../api/generated/@tanstack/react-query.gen';
import { NO_REFRESH, refreshServerData } from '../api/queryClient';
import { useAuth } from '../auth/useAuth';
import { socket } from './socket';
import type { Notification } from '../api/generated';

export type NotificationPush = { notification: Notification };

const PAGE = 20;
const MOST = 100;

export function useNotifications() {
  const { status } = useAuth();
  const enabled = status === 'authenticated';
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState(PAGE);
  const LIST = useMemo(() => ({ query: { limit } }), [limit]);
  const list = useQuery({ ...listNotificationsOptions(LIST), enabled, placeholderData: keepPreviousData });
  const unread = useQuery({ ...getUnreadNotificationCountOptions(), enabled });

  useEffect(() => {
    if (!enabled) return;
    const onNew = ({ notification }: NotificationPush) => {
      queryClient.setQueryData<NotificationPage>(listNotificationsQueryKey(LIST), (page) =>
        page
          ? {
              ...page,
              items: [notification, ...page.items.filter((existing) => existing.id !== notification.id)],
            }
          : page,
      );
      void refreshServerData(queryClient, [
        listNotificationsQueryKey(),
        getUnreadNotificationCountQueryKey(),
      ]);
    };
    const onCount = ({ count }: UnreadNotificationCount) => {
      queryClient.setQueryData(getUnreadNotificationCountQueryKey(), { count });
    };
    const onConnect = () => {
      void queryClient.invalidateQueries({ queryKey: listNotificationsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getUnreadNotificationCountQueryKey() });
    };
    socket.on('notification:new', onNew);
    socket.on('notification:unread-count', onCount);
    socket.on('connect', onConnect);
    return () => {
      socket.off('notification:new', onNew);
      socket.off('notification:unread-count', onCount);
      socket.off('connect', onConnect);
    };
  }, [enabled, queryClient, LIST]);

  const markRead = useMutation({
    ...markNotificationReadMutation(),
    meta: NO_REFRESH,
    onSuccess: (updated) => {
      queryClient.setQueryData<NotificationPage>(listNotificationsQueryKey(LIST), (page) =>
        page
          ? {
              ...page,
              items: page.items.map((existing) => (existing.id === updated.id ? updated : existing)),
            }
          : page,
      );
      return queryClient.invalidateQueries({ queryKey: getUnreadNotificationCountQueryKey() });
    },
  });

  const markAllRead = useMutation({
    ...markAllNotificationsReadMutation(),
    meta: NO_REFRESH,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: listNotificationsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getUnreadNotificationCountQueryKey() }),
      ]),
  });

  return {
    items: list.data?.items ?? [],
    isPending: list.isPending,
    isError: list.isError,
    unreadCount: unread.data?.count ?? 0,
    hasEarlier: Boolean(list.data?.nextCursor) && limit < MOST,
    showEarlier: () => setLimit((current) => Math.min(current + PAGE, MOST)),
    markRead,
    markAllRead,
  };
}
