import './NotificationBell.css'
import { useState, type MouseEvent } from 'react'
import IconButton from '@mui/material/IconButton'
import Badge from '@mui/material/Badge'
import Menu from '@mui/material/Menu'
import NotificationsIcon from '@mui/icons-material/Notifications'
import { useNavigate } from 'react-router'
import type { Notification } from '../../api/types'
import { useAuth } from '../../auth/useAuth'
import { notificationLink } from '../../realtime/notificationLink'
import { useNotifications } from '../../realtime/useNotifications'
import { NotificationList } from './NotificationList'

// data-* attributes cannot appear in typed slotProps literals; spreading a plain record sidesteps that.
const BADGE_TEST_ID: Record<string, string> = { 'data-testid': 'notification-badge' }
const MENU_TEST_ID: Record<string, string> = { 'data-testid': 'notification-menu' }

// Section 12.7: IconButton + Badge (hidden at 0) opening a Menu with the inbox. Clicking an item marks it
// read and navigates to notificationLink(notification).
export function NotificationBell() {
  const { user } = useAuth()
  const { items, isPending, isError, unreadCount, markRead, markAllRead } = useNotifications()
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  function open(event: MouseEvent<HTMLElement>) {
    setAnchor(event.currentTarget)
  }
  function close() {
    setAnchor(null)
  }
  function onSelect(notification: Notification) {
    if (!notification.readAt) markRead.mutate(notification.id)
    close()
    if (user) void navigate(notificationLink(notification, user))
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
          onMarkAllRead={() => markAllRead.mutate()}
        />
      </Menu>
    </div>
  )
}
