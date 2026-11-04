import type { Me, Notification } from '../api/generated/portal';
import { homeFor, portalBase } from '../auth/store';
import { toShortId } from '../lib/ids';

export function notificationLink(notification: Notification, user: Me): string {
  const { kind, data } = notification;
  if (user.role === 'admin') return homeFor(user);
  const base = portalBase(user);
  if (kind === 'invoice.issued' && data.invoiceId && user.role === 'owner') {
    return `${base}/invoices/${toShortId(data.invoiceId)}`;
  }
  if (kind === 'message.received' && data.conversationId) {
    const segment = user.role === 'vet' ? 'inbox' : 'messages';
    return `${base}/${segment}/${toShortId(data.conversationId)}`;
  }
  if (kind === 'insight.no_show_risk' && data.appointmentId && user.role === 'vet') {
    return `${base}/appointments/${toShortId(data.appointmentId)}`;
  }
  if (kind.startsWith('appointment.') && data.appointmentId) {
    return user.role === 'vet'
      ? `${base}/appointments/${toShortId(data.appointmentId)}`
      : `${base}/appointments`;
  }
  if (data.petId) {
    return user.role === 'vet'
      ? `${base}/patients/${toShortId(data.petId)}`
      : `${base}/pets/${toShortId(data.petId)}`;
  }
  return homeFor(user);
}
