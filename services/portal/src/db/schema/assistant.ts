import { index, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { idColumn, timestamps } from './_shared.js';
import { clinics } from './clinics.js';
import { owners } from './owners.js';
import { pets } from './pets.js';
import { ASSISTANT_MESSAGE_ROLES, type Urgency } from '../../common/vocabulary.js';

export const assistantMessageRole = pgEnum('assistant_message_role', ASSISTANT_MESSAGE_ROLES);
export type { AssistantMessageRole } from '../../common/vocabulary.js';

export type StoredCitation = { recordId?: string; articleId?: string; label: string };
export type StoredSuggestedAppointment = {
  urgency: Urgency;
  durationMinutes: number;
};

export const assistantConversations = pgTable(
  'assistant_conversations',
  {
    id: idColumn(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => owners.id),
    petId: uuid('pet_id')
      .notNull()
      .references(() => pets.id),
    title: text('title').notNull(),
    ...timestamps,
  },
  (table) => [
    index('assistant_conversations_owner_updated_idx').on(table.clinicId, table.ownerId, table.updatedAt),
  ],
);

export const assistantMessages = pgTable(
  'assistant_messages',
  {
    id: idColumn(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => assistantConversations.id, { onDelete: 'cascade' }),
    role: assistantMessageRole('role').notNull(),
    content: text('content').notNull(),
    citations: jsonb('citations').$type<StoredCitation[]>().notNull().default([]),
    suggestedAppointment: jsonb('suggested_appointment').$type<StoredSuggestedAppointment>(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('assistant_messages_conversation_created_idx').on(table.conversationId, table.createdAt)],
);

export type AssistantConversation = typeof assistantConversations.$inferSelect;
export type NewAssistantConversation = typeof assistantConversations.$inferInsert;
export type AssistantMessage = typeof assistantMessages.$inferSelect;
export type NewAssistantMessage = typeof assistantMessages.$inferInsert;
