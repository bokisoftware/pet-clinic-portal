import type { Notification } from '../../../../../api/generated';

export type Props = {
  items: Notification[];
  isPending: boolean;
  isError: boolean;
  unreadCount: number;
  onSelect: (notification: Notification) => void;
  onMarkAllRead: () => void;
  hasEarlier: boolean;
  onEarlier: () => void;
};
