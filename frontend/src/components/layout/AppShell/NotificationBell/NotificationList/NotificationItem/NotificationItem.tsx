import './NotificationItem.css';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { firstLine } from '../../../../../../lib/campaigns';
import type { Props } from './NotificationItem.types';
import { kindLabel } from './NotificationItem.helpers';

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
      <div className="text">
        <Typography className="kind" variant="caption">
          {kindLabel(notification.kind)}
        </Typography>
        <Typography className="title" variant="body2">
          {notification.title}
        </Typography>
        <Typography className="body" variant="caption" data-testid="notification-body">
          {notification.kind === 'campaign.message' ? firstLine(notification.body) : notification.body}
        </Typography>
      </div>
      {unread && <span className="dot" aria-label="unread" />}
    </MenuItem>
  );
}
