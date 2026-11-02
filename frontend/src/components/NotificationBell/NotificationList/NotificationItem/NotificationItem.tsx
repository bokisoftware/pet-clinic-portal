import './NotificationItem.css';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import type { Notification, NotificationKind } from '../../../../api/types';

type Props = { notification: Notification; onSelect: (notification: Notification) => void };

const KIND_LABEL: Record<NotificationKind, string> = {
  'appointment.requested': 'New booking',
  'appointment.confirmed': 'Confirmed',
  'appointment.cancelled': 'Cancelled',
  'appointment.completed': 'Visit completed',
  'appointment.reminder': 'Reminder',
  'vaccination.due': 'Vaccination due',
  'record.created': 'New record',
  'invoice.issued': 'Invoice',
  'insight.weight_anomaly': 'Weight change',
  'insight.no_show_risk': 'Likely no-show',
  'message.received': 'Message',
  'campaign.message': 'From your clinic',
};

export function kindLabel(kind: NotificationKind): string {
  return KIND_LABEL[kind];
}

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
        <Typography className="body" variant="caption">
          {notification.body}
        </Typography>
      </div>
      {unread && <span className="dot" aria-label="unread" />}
    </MenuItem>
  );
}
