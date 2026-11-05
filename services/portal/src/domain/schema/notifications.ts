import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { users } from './users.js';

export const notificationKind = pgEnum('notification_kind', [
  'appointment.requested',
  'appointment.confirmed',
  'appointment.cancelled',
  'appointment.completed',
  'appointment.reminder',
  'vaccination.due',
  'record.created',
  'invoice.issued',
  'insight.weight_anomaly',
  'insight.no_show_risk',
  'message.received',
  'campaign.message',
]);
export type NotificationKind = (typeof notificationKind.enumValues)[number];

export type AppointmentNotificationData = { petId: string; appointmentId: string };
export type RecordNotificationData = { petId: string; recordId: string };
export type InvoiceNotificationData = { invoiceId: string; petId: string };
export type WeightAnomalyNotificationData = { petId: string };
export type NoShowRiskNotificationData = { appointmentId: string };
export type MessageNotificationData = { conversationId: string; petId?: string };
export type CampaignNotificationData = {
  deliveryId: string;
  campaignId: string;
  title: string;
  body: string;
  link: string | null;
};

export type NotificationDataByKind = {
  'appointment.requested': AppointmentNotificationData;
  'appointment.confirmed': AppointmentNotificationData;
  'appointment.cancelled': AppointmentNotificationData;
  'appointment.completed': AppointmentNotificationData;
  'appointment.reminder': AppointmentNotificationData;
  'vaccination.due': RecordNotificationData;
  'record.created': RecordNotificationData;
  'invoice.issued': InvoiceNotificationData;
  'insight.weight_anomaly': WeightAnomalyNotificationData;
  'insight.no_show_risk': NoShowRiskNotificationData;
  'message.received': MessageNotificationData;
  'campaign.message': CampaignNotificationData;
};

export type NotificationData = NotificationDataByKind[NotificationKind];

export type NotificationContent = {
  [K in NotificationKind]: { kind: K; data: NotificationDataByKind[K] };
}[NotificationKind];

export const notifications = pgTable(
  'notifications',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    recipientUserId: uuid('recipient_user_id')
      .notNull()
      .references(() => users.id),
    kind: notificationKind('kind').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    data: jsonb('data').$type<NotificationData>().notNull(),
    dedupeKey: text('dedupe_key').unique(),
    readAt: timestamp('read_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [index('notifications_inbox_idx').on(t.recipientUserId, t.readAt, t.createdAt.desc())],
);

export type StoredNotification = typeof notifications.$inferSelect;

export type Notification = {
  [K in NotificationKind]: Omit<StoredNotification, 'kind' | 'data'> & {
    kind: K;
    data: NotificationDataByKind[K];
  };
}[NotificationKind];

const REQUIRED_DATA: { [K in NotificationKind]: readonly (keyof NotificationDataByKind[K])[] } = {
  'appointment.requested': ['petId', 'appointmentId'],
  'appointment.confirmed': ['petId', 'appointmentId'],
  'appointment.cancelled': ['petId', 'appointmentId'],
  'appointment.completed': ['petId', 'appointmentId'],
  'appointment.reminder': ['petId', 'appointmentId'],
  'vaccination.due': ['petId', 'recordId'],
  'record.created': ['petId', 'recordId'],
  'invoice.issued': ['invoiceId', 'petId'],
  'insight.weight_anomaly': ['petId'],
  'insight.no_show_risk': ['appointmentId'],
  'message.received': ['conversationId'],
  'campaign.message': ['deliveryId', 'campaignId', 'title', 'body', 'link'],
};

function matchesKind(row: StoredNotification): row is Notification {
  const required: readonly string[] = REQUIRED_DATA[row.kind];
  return required.every((key) => key in row.data);
}

export function notificationRow(row: StoredNotification): Notification {
  if (matchesKind(row)) return row;
  throw new Error(`notification ${row.id} holds data that does not fit ${row.kind}`);
}
export type NewNotification = NotificationContent & Omit<typeof notifications.$inferInsert, 'kind' | 'data'>;
