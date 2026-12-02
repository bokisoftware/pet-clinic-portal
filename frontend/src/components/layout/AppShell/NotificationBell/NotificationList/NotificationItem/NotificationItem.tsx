import './NotificationItem.css';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { firstLine } from '../../../../../../utils/campaigns';
import { when } from '../../../../../messaging/ConversationList/ConversationList';
import type { Notification } from '../../../../../../api/generated';

export type Props = { notification: Notification; onSelect: (notification: Notification) => void };

export function NotificationItem({ notification, onSelect }: Props) {
  const unread = notification.readAt === null;
  return (
    <MenuItem
      component="li"
      className={clsx('notification-item', unread && 'unread')}
      onClick={() => onSelect(notification)}
      data-testid="notification-item"
      data-kind={notification.kind}
    >
      {unread ? <span className="dot" role="img" aria-label="unread" /> : <span className="dot" />}
      <div className="text">
        <div className="top">
          <Typography className="title" variant="body2">
            {notification.title}
          </Typography>
          <Typography className="when" variant="caption">
            {when(notification.createdAt)}
          </Typography>
        </div>
        <Typography className="body" variant="caption" data-testid="notification-body">
          {notification.kind === 'campaign.message' ? firstLine(notification.body) : notification.body}
        </Typography>
      </div>
    </MenuItem>
  );
}
