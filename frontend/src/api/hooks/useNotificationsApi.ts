import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../client'

// Raw inbox calls (section 12.7). realtime/useNotifications.ts composes them with the socket.

export const NOTIFICATIONS_LIST_KEY = ['notifications', 'list'] as const
export const NOTIFICATIONS_UNREAD_KEY = ['notifications', 'unread-count'] as const

export async function fetchNotifications(limit = 20) {
  return unwrap(await api.GET('/api/v1/notifications', { params: { query: { limit } } }))
}

export async function fetchUnreadCount() {
  return unwrap(await api.GET('/api/v1/notifications/unread-count'))
}

export async function markNotificationRead(id: string) {
  return unwrap(await api.POST('/api/v1/notifications/{id}/read', { params: { path: { id } } }))
}

export async function markAllNotificationsRead() {
  return unwrap(await api.POST('/api/v1/notifications/read-all'))
}

export function useNotificationListQuery(enabled: boolean) {
  return useQuery({ queryKey: NOTIFICATIONS_LIST_KEY, queryFn: () => fetchNotifications(), enabled })
}

export function useUnreadCountQuery(enabled: boolean) {
  return useQuery({ queryKey: NOTIFICATIONS_UNREAD_KEY, queryFn: fetchUnreadCount, enabled })
}
