import './NotificationList.css';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import { ErrorState } from '../../../../ui/ErrorState';
import { LoadingState } from '../../../../ui/LoadingState';
import { NotificationItem } from './NotificationItem';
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

export function NotificationList({
  items,
  isPending,
  isError,
  unreadCount,
  onSelect,
  onMarkAllRead,
  hasEarlier,
  onEarlier,
}: Props) {
  return (
    <div className="notification-list">
      <div className="header">
        <Typography className="title" variant="subtitle1">
          Notifications
        </Typography>
        <Button
          size="small"
          disabled={unreadCount === 0}
          onClick={onMarkAllRead}
          data-testid="notification-mark-all-read"
        >
          Mark all read
        </Button>
      </div>
      {isPending && <LoadingState label="Loading notifications" />}
      {isError && <ErrorState message="Notifications could not be loaded." />}
      {!isPending && !isError && items.length === 0 && (
        <Typography className="empty" variant="body2" data-testid="notification-empty">
          No notifications
        </Typography>
      )}
      <ul className="items">
        {items.map((notification) => (
          <NotificationItem key={notification.id} notification={notification} onSelect={onSelect} />
        ))}
      </ul>
      {hasEarlier && (
        <Button className="earlier" size="small" onClick={onEarlier} data-testid="notification-earlier">
          Show earlier
        </Button>
      )}
    </div>
  );
}
