import { asc, count, desc, eq, type SQL } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import {
  assistantConversations,
  assistantMessages,
  type AssistantConversation,
  type AssistantMessage,
  type NewAssistantMessage,
} from '../../db/schema/assistant.js';
import { inClinic } from '../../db/scoped.js';

export type AssistantConversationSummary = AssistantConversation & { messageCount: number };

export type AssistantTurn = {
  question: Omit<NewAssistantMessage, 'conversationId' | 'role'> & { createdAt: Date };
  answer: Omit<NewAssistantMessage, 'conversationId' | 'role'> & { createdAt: Date };
};

export type NewAssistantThread = {
  clinicId: string;
  ownerId: string;
  petId: string | null;
  title: string;
};

export interface AssistantConversationsRepo {
  list(clinicId: string, ownerId: string, petId?: string): Promise<AssistantConversationSummary[]>;
  find(clinicId: string, ownerId: string, id: string): Promise<AssistantConversation | undefined>;
  messages(conversationId: string): Promise<AssistantMessage[]>;
  addTurn(
    conversation: string | NewAssistantThread,
    turn: AssistantTurn,
  ): Promise<{ conversation: AssistantConversation; messages: AssistantMessage[] } | null>;
  delete(clinicId: string, ownerId: string, id: string): Promise<boolean>;
}

export class AssistantConversationsRepository implements AssistantConversationsRepo {
  constructor(private readonly db: Db) {}

  async list(clinicId: string, ownerId: string, petId?: string): Promise<AssistantConversationSummary[]> {
    const filters: SQL[] = [eq(assistantConversations.ownerId, ownerId)];
    if (petId) filters.push(eq(assistantConversations.petId, petId));
    const rows = await this.db
      .select({ conversation: assistantConversations, messageCount: count(assistantMessages.id) })
      .from(assistantConversations)
      .leftJoin(assistantMessages, eq(assistantMessages.conversationId, assistantConversations.id))
      .where(inClinic(assistantConversations, clinicId, ...filters))
      .groupBy(assistantConversations.id)
      .orderBy(desc(assistantConversations.updatedAt), desc(assistantConversations.createdAt));
    return rows.map((row) => ({ ...row.conversation, messageCount: Number(row.messageCount) }));
  }

  async find(clinicId: string, ownerId: string, id: string): Promise<AssistantConversation | undefined> {
    const [row] = await this.db
      .select()
      .from(assistantConversations)
      .where(
        inClinic(
          assistantConversations,
          clinicId,
          eq(assistantConversations.ownerId, ownerId),
          eq(assistantConversations.id, id),
        ),
      )
      .limit(1);
    return row;
  }

  async messages(conversationId: string): Promise<AssistantMessage[]> {
    return this.db
      .select()
      .from(assistantMessages)
      .where(eq(assistantMessages.conversationId, conversationId))
      .orderBy(asc(assistantMessages.createdAt));
  }

  async addTurn(
    conversation: string | NewAssistantThread,
    turn: AssistantTurn,
  ): Promise<{ conversation: AssistantConversation; messages: AssistantMessage[] } | null> {
    return this.db.transaction(async (tx) => {
      const [saved] =
        typeof conversation === 'string'
          ? await tx
              .update(assistantConversations)
              .set({ updatedAt: turn.answer.createdAt })
              .where(eq(assistantConversations.id, conversation))
              .returning()
          : await tx
              .insert(assistantConversations)
              .values({
                ...conversation,
                createdAt: turn.question.createdAt,
                updatedAt: turn.answer.createdAt,
              })
              .returning();
      if (!saved) return null;
      const messages = await tx
        .insert(assistantMessages)
        .values([
          { ...turn.question, conversationId: saved.id, role: 'user' },
          { ...turn.answer, conversationId: saved.id, role: 'assistant' },
        ])
        .returning();
      return { conversation: saved, messages };
    });
  }

  async delete(clinicId: string, ownerId: string, id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(assistantConversations)
      .where(
        inClinic(
          assistantConversations,
          clinicId,
          eq(assistantConversations.ownerId, ownerId),
          eq(assistantConversations.id, id),
        ),
      )
      .returning({ id: assistantConversations.id });
    return deleted.length > 0;
  }
}
