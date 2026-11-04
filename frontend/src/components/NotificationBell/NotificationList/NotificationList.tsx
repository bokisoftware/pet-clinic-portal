import './NotificationList.css';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import type { Notification } from '../../../api/generated/portal';
import { ErrorState } from '../../ErrorState';
import { LoadingState } from '../../LoadingState';
import { NotificationItem } from './NotificationItem';

type Props = {
  items: Notification[];
  isPending: boolean;
  isError: boolean;
  unreadCount: number;
  onSelect: (notification: Notification) => void;
  onMarkAllRead: () => void;
};

export function NotificationList({ items, isPending, isError, unreadCount, onSelect, onMarkAllRead }: Props) {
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
      <Divider />
      {isPending && <LoadingState label="Loading notifications" />}
      {isError && <ErrorState message="Notifications could not be loaded." />}
      {!isPending && !isError && items.length === 0 && (
        <Typography className="empty" variant="body2" data-testid="notification-empty">
          No notifications
        </Typography>
      )}
      <ul className="items">
        {items.map((n) => (
          <NotificationItem key={n.id} notification={n} onSelect={onSelect} />
        ))}
      </ul>
    </div>
  );
}
