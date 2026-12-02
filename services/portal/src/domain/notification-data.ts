import { Type, type Static, type TObject } from '@sinclair/typebox';
import { Id, Nullable } from '../common/schema.js';
import { inOrder, NOTIFICATION_KINDS, type NotificationKind } from './vocabulary.js';

export const NOTIFICATION_GROUPS = {
  AppointmentNotification: {
    kinds: [
      'appointment.requested',
      'appointment.confirmed',
      'appointment.cancelled',
      'appointment.completed',
      'appointment.reminder',
    ],
    data: Type.Object({ petId: Id, appointmentId: Id }, { title: 'AppointmentNotificationData' }),
  },
  RecordNotification: {
    kinds: ['vaccination.due', 'record.created'],
    data: Type.Object({ petId: Id, recordId: Id }, { title: 'RecordNotificationData' }),
  },
  InvoiceNotification: {
    kinds: ['invoice.issued'],
    data: Type.Object({ invoiceId: Id, petId: Id }, { title: 'InvoiceNotificationData' }),
  },
  WeightAnomalyNotification: {
    kinds: ['insight.weight_anomaly'],
    data: Type.Object({ petId: Id }, { title: 'WeightAnomalyNotificationData' }),
  },
  NoShowRiskNotification: {
    kinds: ['insight.no_show_risk'],
    data: Type.Object({ appointmentId: Id }, { title: 'NoShowRiskNotificationData' }),
  },
  MessageNotification: {
    kinds: ['message.received'],
    data: Type.Object({ conversationId: Id, petId: Type.Optional(Id) }, { title: 'MessageNotificationData' }),
  },
  CampaignNotification: {
    kinds: ['campaign.message'],
    data: Type.Object(
      {
        deliveryId: Id,
        campaignId: Id,
        title: Type.String(),
        body: Type.String(),
        link: Nullable(Type.String()),
      },
      { title: 'CampaignNotificationData' },
    ),
  },
} as const satisfies Record<string, { kinds: readonly NotificationKind[]; data: TObject }>;

type Groups = typeof NOTIFICATION_GROUPS;
type DataOf<K extends NotificationKind> = {
  [G in keyof Groups]: K extends Groups[G]['kinds'][number] ? Static<Groups[G]['data']> : never;
}[keyof Groups];

export type NotificationDataByKind = { [K in NotificationKind]: DataOf<K> };
export type NotificationData = NotificationDataByKind[NotificationKind];

const groups = NOTIFICATION_GROUPS;
inOrder(NOTIFICATION_KINDS)([
  ...groups.AppointmentNotification.kinds,
  ...groups.RecordNotification.kinds,
  ...groups.InvoiceNotification.kinds,
  ...groups.WeightAnomalyNotification.kinds,
  ...groups.NoShowRiskNotification.kinds,
  ...groups.MessageNotification.kinds,
  ...groups.CampaignNotification.kinds,
]);

export function notificationDataSchema(kind: NotificationKind): TObject {
  for (const group of Object.values(NOTIFICATION_GROUPS)) {
    const kinds: readonly NotificationKind[] = group.kinds;
    if (kinds.includes(kind)) return group.data;
  }
  throw new Error(`no notification group holds ${kind}`);
}
