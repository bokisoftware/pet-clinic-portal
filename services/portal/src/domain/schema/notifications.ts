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

export type NotificationData = {
  petId?: string;
  appointmentId?: string;
  recordId?: string;
  invoiceId?: string;
  conversationId?: string;
  deliveryId?: string;
  campaignId?: string;
  title?: string;
  body?: string;
  link?: string | null;
};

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

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
