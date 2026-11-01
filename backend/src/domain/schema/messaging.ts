import { index, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { idColumn, timestamps } from './_shared.js'
import { clinics } from './clinics.js'
import { owners } from './owners.js'
import { pets } from './pets.js'
import { users } from './users.js'

export const conversationStatus = pgEnum('conversation_status', ['open', 'closed'])
export type ConversationStatus = (typeof conversationStatus.enumValues)[number]

export const conversations = pgTable(
  'conversations',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => owners.id),
    petId: uuid('pet_id').references(() => pets.id),
    subject: text('subject').notNull(),
    status: conversationStatus('status').notNull().default('open'),
    assignedVetUserId: uuid('assigned_vet_user_id').references(() => users.id),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [
    index('conversations_clinic_last_idx').on(t.clinicId, t.lastMessageAt),
    index('conversations_owner_idx').on(t.ownerId),
  ],
)

export const messages = pgTable(
  'messages',
  {
    id: idColumn(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    authorUserId: uuid('author_user_id')
      .notNull()
      .references(() => users.id),
    body: text('body').notNull(),
    ...timestamps,
  },
  (t) => [index('messages_conversation_created_idx').on(t.conversationId, t.createdAt)],
)

export const conversationReads = pgTable(
  'conversation_reads',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    lastReadAt: timestamp('last_read_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.conversationId, t.userId] })],
)

export type Conversation = typeof conversations.$inferSelect
export type NewConversation = typeof conversations.$inferInsert
export type Message = typeof messages.$inferSelect
export type NewMessage = typeof messages.$inferInsert
