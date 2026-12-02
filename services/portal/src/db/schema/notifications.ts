import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { users } from './users.js';
import { NOTIFICATION_KINDS, type NotificationKind } from '../../domain/vocabulary.js';
import {
  notificationDataSchema,
  type NotificationData,
  type NotificationDataByKind,
} from '../../domain/notification-data.js';

export const notificationKind = pgEnum('notification_kind', NOTIFICATION_KINDS);
export type { NotificationKind } from '../../domain/vocabulary.js';

export type { NotificationData, NotificationDataByKind } from '../../domain/notification-data.js';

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
  (table) => [
    index('notifications_inbox_idx').on(table.recipientUserId, table.readAt, table.createdAt.desc()),
  ],
);

export type StoredNotification = typeof notifications.$inferSelect;

export type Notification = {
  [K in NotificationKind]: Omit<StoredNotification, 'kind' | 'data'> & {
    kind: K;
    data: NotificationDataByKind[K];
  };
}[NotificationKind];

function matchesKind(row: StoredNotification): row is Notification {
  const required: readonly string[] = notificationDataSchema(row.kind).required ?? [];
  return required.every((key) => key in row.data);
}

export function notificationRow(row: StoredNotification): Notification {
  if (matchesKind(row)) return row;
  throw new Error(`notification ${row.id} holds data that does not fit ${row.kind}`);
}
export type NewNotification = NotificationContent & Omit<typeof notifications.$inferInsert, 'kind' | 'data'>;
