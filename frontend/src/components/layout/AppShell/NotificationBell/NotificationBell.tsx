import { usePhone } from '../../../../hooks/usePhone';
import './NotificationBell.css';
import { useState, type MouseEvent } from 'react';
import IconButton from '@mui/material/IconButton';
import Badge from '@mui/material/Badge';
import Menu from '@mui/material/Menu';
import NotificationsIcon from '@mui/icons-material/Notifications';
import { useNavigate } from 'react-router';
import {
  recordDeliveryClick,
  type CampaignNotificationData,
  type Notification,
} from '../../../../api/generated';
import { useAuth } from '../../../../auth/useAuth';
import { linkTarget } from '../../../../utils/campaigns';
import { markScenarioStep } from '../../../../lib/scenarios';
import { notificationLink } from '../../../../realtime/notificationLink';
import { useNotifications } from '../../../../realtime/useNotifications';
import { NotificationList } from './NotificationList';

const BADGE_TEST_ID: Record<string, string> = { 'data-testid': 'notification-badge' };

const MENU_TEST_ID: Record<string, string> = { 'data-testid': 'notification-menu' };

export function NotificationBell() {
  const { user } = useAuth();
  const { items, isPending, isError, unreadCount, markRead, markAllRead, hasEarlier, showEarlier } =
    useNotifications();
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const phone = usePhone();

  function open(event: MouseEvent<HTMLElement>) {
    setAnchor(event.currentTarget);
  }
  function close() {
    setAnchor(null);
  }
  async function openCampaignLink({ deliveryId, link }: CampaignNotificationData) {
    const target = link ? linkTarget(link) : null;
    if (!link || !target) return;
    const click = recordDeliveryClick({ path: { id: deliveryId }, body: { link } }).catch(() => undefined);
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
    if (notification.kind === 'campaign.message') {
      if (user?.role === 'owner') markScenarioStep('admin.campaign.read');
      void openCampaignLink(notification.data);
    } else if (user) void navigate(notificationLink(notification, user));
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
        slotProps={{
          backdrop: { invisible: !phone },
          paper: { className: 'notification-bell-paper' },
          list: { ...MENU_TEST_ID, disablePadding: true },
        }}
      >
        <NotificationList
          items={items}
          isPending={isPending}
          isError={isError}
          unreadCount={unreadCount}
          onSelect={onSelect}
          onMarkAllRead={() => markAllRead.mutate({})}
          hasEarlier={hasEarlier}
          onEarlier={showEarlier}
        />
      </Menu>
    </div>
  );
}
