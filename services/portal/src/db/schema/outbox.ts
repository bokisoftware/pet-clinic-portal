import { sql } from 'drizzle-orm';
import { bigserial, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export type CloudEvent = {
  specversion: '1.0';
  id: string;
  source: string;
  type: string;
  time: string;
  subject: string;
  datacontenttype: 'application/json';
  data: Record<string, unknown>;
};

export const outboxEvents = pgTable(
  'outbox_events',
  {
    id: uuid('id').primaryKey(),
    sequence: bigserial('sequence', { mode: 'number' }).notNull(),
    topic: text('topic').notNull(),
    messageKey: text('message_key').notNull(),
    envelope: jsonb('envelope').$type<CloudEvent>().notNull(),
    traceparent: text('traceparent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    deadAt: timestamp('dead_at', { withTimezone: true }),
  },
  (table) => [
    index('outbox_events_pending_idx')
      .on(table.sequence)
      .where(sql`published_at is null`),
    index('outbox_events_clinic_idx').on(sql`(${table.envelope} -> 'data' ->> 'clinicId')`, table.sequence),
  ],
);

export const consumedEvents = pgTable('consumed_events', {
  id: uuid('id').primaryKey(),
  type: text('type').notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }).notNull().defaultNow(),
});

export type OutboxEvent = typeof outboxEvents.$inferSelect;
