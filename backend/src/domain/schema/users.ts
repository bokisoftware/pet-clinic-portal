import { sql } from 'drizzle-orm'
import { boolean, check, integer, pgEnum, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'

export const userRole = pgEnum('user_role', ['owner', 'vet', 'admin'])
export type UserRole = (typeof userRole.enumValues)[number]

export const users = pgTable(
  'users',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id').references(() => clinics.id),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRole('role').notNull(),
    displayName: text('display_name').notNull(),
    specialties: text('specialties').array(),
    isManager: boolean('is_manager').notNull().default(false),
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
  ],
)

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
