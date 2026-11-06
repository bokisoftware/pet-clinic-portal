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
import { USER_ROLES, type DateOrder, type HourCycle } from '../../common/vocabulary.js';

export type { DateOrder, HourCycle, UserRole } from '../../common/vocabulary.js';
export type UserPreferences = { timeZone?: string; dateOrder?: DateOrder; hourCycle?: HourCycle };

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
  (t) => [
    check('users_role_clinic_check', sql`(${t.role} in ('owner', 'vet')) = (${t.clinicId} is not null)`),
    uniqueIndex('users_clinic_email_unique').on(t.clinicId, t.email),
    uniqueIndex('users_admin_email_unique')
      .on(t.email)
      .where(sql`${t.clinicId} is null`),
    uniqueIndex('users_vet_email_unique')
      .on(t.email)
      .where(sql`${t.role} = 'vet'`),
    uniqueIndex('users_invite_token_unique')
      .on(t.inviteTokenHash)
      .where(sql`${t.inviteTokenHash} is not null`),
    check('users_admin_flag_vets_only_check', sql`not ${t.isAdmin} or ${t.role} = 'vet'`),
    check('users_password_unless_owner_check', sql`${t.passwordHash} is not null or ${t.role} = 'owner'`),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
