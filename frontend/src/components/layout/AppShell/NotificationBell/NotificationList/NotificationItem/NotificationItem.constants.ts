import type { Notification } from '../../../../../../api/generated';

export const KIND_LABEL: Record<Notification['kind'], string> = {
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
