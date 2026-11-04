import './NotificationBell.css';
import { useState, type MouseEvent } from 'react';
import IconButton from '@mui/material/IconButton';
import Badge from '@mui/material/Badge';
import Menu from '@mui/material/Menu';
import NotificationsIcon from '@mui/icons-material/Notifications';
import { useNavigate } from 'react-router';
import { recordDeliveryClick } from '../../api/generated/campaigns';
import type { Notification } from '../../api/generated/portal';
import { useAuth } from '../../auth/useAuth';
import { linkTarget } from '../../lib/campaigns';
import { notificationLink } from '../../realtime/notificationLink';
import { useNotifications } from '../../realtime/useNotifications';
import { NotificationList } from './NotificationList';

const BADGE_TEST_ID: Record<string, string> = { 'data-testid': 'notification-badge' };
const MENU_TEST_ID: Record<string, string> = { 'data-testid': 'notification-menu' };

export function NotificationBell() {
  const { user } = useAuth();
  const { items, isPending, isError, unreadCount, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  function open(event: MouseEvent<HTMLElement>) {
    setAnchor(event.currentTarget);
  }
  function close() {
    setAnchor(null);
  }
  async function openCampaignLink(notification: Notification) {
    const { deliveryId, link } = notification.data;
    const target = link ? linkTarget(link) : null;
    if (!link || !target) return;
    const click = deliveryId
      ? recordDeliveryClick({ path: { id: deliveryId }, body: { link } }).catch(() => undefined)
      : undefined;
    if (target.kind === 'external') {
      window.open(target.url, '_blank', 'noopener,noreferrer');
      return;
    }
    await click;
    void navigate(target.path);
  }

  function onSelect(notification: Notification) {
    if (!notification.readAt) markRead.mutate({ path: { id: notification.id } });
    close();
    if (notification.kind === 'campaign.message') void openCampaignLink(notification);
    else if (user) void navigate(notificationLink(notification, user));
  }

  return (
    <div className="notification-bell">
      <IconButton color="inherit" onClick={open} aria-label="Notifications" data-testid="notification-bell">
        <Badge
          badgeContent={unreadCount}
          color="error"
          invisible={unreadCount === 0}
          slotProps={{ badge: { ...BADGE_TEST_ID } }}
        >
          <NotificationsIcon />
        </Badge>
      </IconButton>
      <Menu
        className="menu"
        anchorEl={anchor}
        open={anchor !== null}
        onClose={close}
        slotProps={{ paper: { className: 'notification-bell-paper' }, list: { ...MENU_TEST_ID } }}
      >
        <NotificationList
          items={items}
          isPending={isPending}
          isError={isError}
          unreadCount={unreadCount}
          onSelect={onSelect}
          onMarkAllRead={() => markAllRead.mutate({})}
        />
      </Menu>
    </div>
  );
}
