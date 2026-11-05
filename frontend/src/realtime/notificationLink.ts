import type { Me, Notification } from '../api/generated';
import { ownerPath, vetPath } from '../app/paths';
import { homeFor } from '../auth/store';

function vetLink(notification: Notification): string {
  switch (notification.kind) {
    case 'appointment.requested':
    case 'appointment.confirmed':
    case 'appointment.cancelled':
    case 'appointment.completed':
    case 'appointment.reminder':
    case 'insight.no_show_risk':
      return vetPath.appointment(notification.data.appointmentId);
    case 'vaccination.due':
    case 'record.created':
    case 'invoice.issued':
    case 'insight.weight_anomaly':
      return vetPath.patient(notification.data.petId);
    case 'message.received':
      return vetPath.conversation(notification.data.conversationId);
    case 'campaign.message':
      return vetPath.today();
  }
}

function ownerLink(notification: Notification, clinicSlug: string): string {
  switch (notification.kind) {
    case 'appointment.requested':
    case 'appointment.confirmed':
    case 'appointment.cancelled':
    case 'appointment.completed':
    case 'appointment.reminder':
    case 'insight.no_show_risk':
      return ownerPath.appointments(clinicSlug);
    case 'vaccination.due':
    case 'record.created':
    case 'insight.weight_anomaly':
      return ownerPath.pet(clinicSlug, notification.data.petId);
    case 'invoice.issued':
      return ownerPath.invoice(clinicSlug, notification.data.invoiceId);
    case 'message.received':
      return ownerPath.conversation(clinicSlug, notification.data.conversationId);
    case 'campaign.message':
      return ownerPath.home(clinicSlug);
  }
}

export function notificationLink(notification: Notification, user: Me): string {
  if (user.role === 'vet') return vetLink(notification);
  if (user.role === 'owner') return ownerLink(notification, user.clinicSlug ?? '');
  return homeFor(user);
}
