import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { idColumn } from './_shared.js';
import { clinics } from './clinics.js';
import { users } from './users.js';
import type { TutorialState } from '../../common/vocabulary.js';

export type TutorialProgress = Record<string, TutorialState>;
export type DemoActivity = Record<string, true>;

export const demoSandboxes = pgTable(
  'demo_sandboxes',
  {
    clinicId: uuid('clinic_id')
      .primaryKey()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    vetUserId: uuid('vet_user_id')
      .notNull()
      .references(() => users.id),
    ownerUserId: uuid('owner_user_id')
      .notNull()
      .references(() => users.id),
    sessionId: uuid('session_id'),
    leasedUntil: timestamp('leased_until', { withTimezone: true }),
    lastLeasedAt: timestamp('last_leased_at', { withTimezone: true }),
    dirty: boolean('dirty').notNull().default(false),
  },
  (table) => [index('demo_sandboxes_last_leased_idx').on(table.lastLeasedAt)],
);

export const demoSessions = pgTable(
  'demo_sessions',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    ipGroup: text('ip_group').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    aiCalls: integer('ai_calls').notNull().default(0),
    tutorial: jsonb('tutorial').$type<TutorialProgress>().notNull().default({}),
    activity: jsonb('activity').$type<DemoActivity>().notNull().default({}),
  },
  (table) => [index('demo_sessions_ip_created_idx').on(table.ipGroup, table.createdAt)],
);

export const demoIpUsage = pgTable(
  'demo_ip_usage',
  {
    day: date('day').notNull(),
    ipGroup: text('ip_group').notNull(),
    aiCalls: integer('ai_calls').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.ipGroup] })],
);

export type DemoSandbox = typeof demoSandboxes.$inferSelect;
export type DemoSession = typeof demoSessions.$inferSelect;
