import type { Me, Notification } from '../api/types'
import { homeFor, portalBase } from '../auth/store'
import { toShortId } from '../lib/ids'

// Maps kind + ids to a portal route (section 12.4). The backend knows nothing about UI routes.
export function notificationLink(notification: Notification, user: Me): string {
  const { kind, data } = notification
  if (user.role === 'admin') return homeFor(user)
  const base = portalBase(user)
  if (kind.startsWith('appointment.') && data.appointmentId) {
    return user.role === 'vet'
      ? `${base}/appointments/${toShortId(data.appointmentId)}`
      : `${base}/appointments`
  }
  if (data.petId) {
    return user.role === 'vet'
      ? `${base}/patients/${toShortId(data.petId)}`
      : `${base}/pets/${toShortId(data.petId)}`
  }
  return homeFor(user)
}
