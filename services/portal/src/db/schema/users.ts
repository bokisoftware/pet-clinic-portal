import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  jsonb,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { USER_ROLES, type DateOrder, type HourCycle } from '../../domain/vocabulary.js';

export type { DateOrder, HourCycle, UserRole } from '../../domain/vocabulary.js';
export type UserPreferences = {
  timeZone?: string;
  dateOrder?: DateOrder;
  hourCycle?: HourCycle;
  aiOff?: string[];
};

export const userRole = pgEnum('user_role', USER_ROLES);

export const users = pgTable(
  'users',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id').references(() => clinics.id),
    email: text('email').notNull(),
    passwordHash: text('password_hash'),
    inviteTokenHash: text('invite_token_hash'),
    inviteExpiresAt: timestamp('invite_expires_at', { withTimezone: true }),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }).defaultNow(),
    verifyTokenHash: text('verify_token_hash'),
    loginTokenHash: text('login_token_hash'),
    loginExpiresAt: timestamp('login_expires_at', { withTimezone: true }),
    role: userRole('role').notNull(),
    displayName: text('display_name').notNull(),
    specialties: text('specialties').array(),
    isManager: boolean('is_manager').notNull().default(false),
    isAdmin: boolean('is_admin').notNull().default(false),
    preferences: jsonb('preferences').$type<UserPreferences>().notNull().default({}),
    tokenVersion: integer('token_version').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (table) => [
    check(
      'users_role_clinic_check',
      sql`(${table.role} in ('owner', 'vet')) = (${table.clinicId} is not null)`,
    ),
    uniqueIndex('users_clinic_email_unique').on(table.clinicId, table.email),
    uniqueIndex('users_admin_email_unique')
      .on(table.email)
      .where(sql`${table.clinicId} is null`),
    uniqueIndex('users_vet_email_unique')
      .on(table.email)
      .where(sql`${table.role} = 'vet'`),
    uniqueIndex('users_invite_token_unique')
      .on(table.inviteTokenHash)
      .where(sql`${table.inviteTokenHash} is not null`),
    check('users_admin_flag_vets_only_check', sql`not ${table.isAdmin} or ${table.role} = 'vet'`),
    check(
      'users_password_unless_owner_check',
      sql`${table.passwordHash} is not null or ${table.role} = 'owner'`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
