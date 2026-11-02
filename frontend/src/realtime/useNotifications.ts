import { useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  type fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATIONS_LIST_KEY,
  NOTIFICATIONS_UNREAD_KEY,
  useNotificationListQuery,
  useUnreadCountQuery,
} from '../api/hooks/useNotificationsApi';
import { APPOINTMENTS_KEY } from '../api/hooks/useAppointments';
import { CONVERSATIONS_KEY } from '../api/hooks/useConversations';
import { PATIENTS_KEY } from '../api/hooks/usePatients';
import { PETS_KEY } from '../api/hooks/usePets';
import type { Notification } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { socket } from './socket';

type ListPage = Awaited<ReturnType<typeof fetchNotifications>>;

export function useNotifications() {
  const { status } = useAuth();
  const enabled = status === 'authenticated';
  const queryClient = useQueryClient();
  const list = useNotificationListQuery(enabled);
  const unread = useUnreadCountQuery(enabled);

  useEffect(() => {
    if (!enabled) return;
    const onNew = ({ notification }: { notification: Notification }) => {
      queryClient.setQueryData<ListPage>(NOTIFICATIONS_LIST_KEY, (page) =>
        page
          ? { ...page, items: [notification, ...page.items.filter((n) => n.id !== notification.id)] }
          : page,
      );
      if (notification.kind.startsWith('appointment.'))
        void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
      if (notification.kind === 'message.received')
        void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
      if (notification.kind === 'record.created') {
        void queryClient.invalidateQueries({ queryKey: PETS_KEY });
        void queryClient.invalidateQueries({ queryKey: PATIENTS_KEY });
      }
    };
    const onCount = ({ count }: { count: number }) => {
      queryClient.setQueryData(NOTIFICATIONS_UNREAD_KEY, { count });
    };
    const onConnect = () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_LIST_KEY });
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_UNREAD_KEY });
    };
    socket.on('notification:new', onNew);
    socket.on('notification:unread-count', onCount);
    socket.on('connect', onConnect);
    return () => {
      socket.off('notification:new', onNew);
      socket.off('notification:unread-count', onCount);
      socket.off('connect', onConnect);
    };
  }, [enabled, queryClient]);

  const markRead = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (updated) => {
      queryClient.setQueryData<ListPage>(NOTIFICATIONS_LIST_KEY, (page) =>
        page ? { ...page, items: page.items.map((n) => (n.id === updated.id ? updated : n)) } : page,
      );
      return queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_UNREAD_KEY });
    },
  });

  const markAllRead = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_LIST_KEY }),
        queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_UNREAD_KEY }),
      ]),
  });

  return {
    items: list.data?.items ?? [],
    isPending: list.isPending,
    isError: list.isError,
    unreadCount: unread.data?.count ?? 0,
    markRead,
    markAllRead,
  };
}
