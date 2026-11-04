import type { Notification } from '../../../api/generated/portal';

export type Props = {
  items: Notification[];
  isPending: boolean;
  isError: boolean;
  unreadCount: number;
  onSelect: (notification: Notification) => void;
  onMarkAllRead: () => void;
};
