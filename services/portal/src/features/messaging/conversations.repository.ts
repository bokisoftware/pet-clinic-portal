import { and, asc, desc, eq, ne, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Db } from '../../db/connection.js';
import {
  conversationDeliveries,
  conversationReads,
  conversations,
  messageAttachments,
  messages,
  type Conversation,
  type ConversationStatus,
  type Message,
  type MessageAttachment,
  type NewConversation,
  type NewMessageAttachment,
  type NewMessage,
} from '../../db/schema/messaging.js';
import { owners } from '../../db/schema/owners.js';
import { pets } from '../../db/schema/pets.js';
import { users } from '../../db/schema/users.js';
import { inClinic } from '../../db/scoped.js';
import type { UserRole } from '../../common/vocabulary.js';
import { firstRow } from '../../db/rows.js';

export type ConversationRow = {
  conversation: Conversation;
  ownerDisplayName: string;
  ownerUserId: string;
  petName: string | null;
  assignedVetName: string | null;
  lastMessageBody: string;
  lastMessageAuthorUserId: string | null;
  unread: boolean;
};

export type AttachmentMeta = { id: string; width: number; height: number };

export type MessageRow = {
  message: Message;
  authorDisplayName: string;
  authorRole: UserRole;
  attachment: AttachmentMeta | null;
};

export type NewAttachment = Omit<NewMessageAttachment, 'messageId' | 'conversationId' | 'clinicId'>;

export type ConversationFilters = {
  status?: ConversationStatus;
  ownerId?: string;
  assignedVetUserId?: string;
  unreadOnly?: boolean;
};

export interface ConversationsRepo {
  list(clinicId: string, viewerUserId: string, filters: ConversationFilters): Promise<ConversationRow[]>;
  find(clinicId: string, id: string, viewerUserId: string): Promise<ConversationRow | undefined>;
  messages(clinicId: string, conversationId: string): Promise<MessageRow[]>;
  start(conversation: NewConversation, first: Omit<NewMessage, 'conversationId'>): Promise<Conversation>;
  addMessage(message: NewMessage, attachment?: NewAttachment): Promise<Message>;
  attachment(clinicId: string, conversationId: string, id: string): Promise<MessageAttachment | undefined>;
  otherSideReadAt(conversationId: string, ownerUserId: string, viewerIsOwner: boolean): Promise<Date | null>;
  update(
    clinicId: string,
    id: string,
    patch: Partial<Pick<Conversation, 'status' | 'assignedVetUserId' | 'triage'>>,
  ): Promise<Conversation | undefined>;
  markRead(conversationId: string, userId: string, at: Date): Promise<void>;
  markDelivered(conversationIds: string[], userId: string, at: Date): Promise<void>;
  otherSideDeliveredAt(
    conversationId: string,
    ownerUserId: string,
    viewerIsOwner: boolean,
  ): Promise<Date | null>;
  findMessage(clinicId: string, conversationId: string, messageId: string): Promise<Message | undefined>;
  editMessage(messageId: string, body: string, at: Date): Promise<void>;
  deleteMessage(messageId: string, at: Date): Promise<void>;
  unreadCount(clinicId: string, viewerUserId: string, ownerId?: string): Promise<number>;
}

const assignedVet = alias(users, 'assigned_vet');
const ownerUser = alias(users, 'owner_user');

function unreadFor(viewerUserId: string): SQL<boolean> {
  return sql<boolean>`exists (
    select 1 from ${messages} m
    where m.conversation_id = ${conversations.id}
      and m.author_user_id <> ${viewerUserId}
      and m.created_at > coalesce(
        (select r.last_read_at from ${conversationReads} r
          where r.conversation_id = ${conversations.id} and r.user_id = ${viewerUserId}),
        'epoch'::timestamptz
      )
  )`;
}

function filtersOf(clinicId: string, viewerUserId: string, filters: ConversationFilters): SQL {
  const where = and(
    eq(conversations.clinicId, clinicId),
    filters.status ? eq(conversations.status, filters.status) : undefined,
    filters.ownerId ? eq(conversations.ownerId, filters.ownerId) : undefined,
    filters.assignedVetUserId ? eq(conversations.assignedVetUserId, filters.assignedVetUserId) : undefined,
    filters.unreadOnly ? unreadFor(viewerUserId) : undefined,
  );
  if (!where) throw new Error('empty conversation filter');
  return where;
}

export class ConversationsRepository implements ConversationsRepo {
  constructor(private readonly db: Db) {}

  private select(viewerUserId: string) {
    return this.db
      .select({
        conversation: conversations,
        ownerDisplayName: ownerUser.displayName,
        ownerUserId: owners.userId,
        petName: pets.name,
        assignedVetName: assignedVet.displayName,
        lastMessageBody: sql<string>`coalesce((select m.body from ${messages} m
          where m.conversation_id = ${conversations.id} order by m.created_at desc limit 1), '')`,
        lastMessageAuthorUserId: sql<string | null>`(select m.author_user_id from ${messages} m
          where m.conversation_id = ${conversations.id} order by m.created_at desc limit 1)`,
        unread: unreadFor(viewerUserId),
      })
      .from(conversations)
      .innerJoin(owners, eq(owners.id, conversations.ownerId))
      .innerJoin(ownerUser, eq(ownerUser.id, owners.userId))
      .leftJoin(pets, eq(pets.id, conversations.petId))
      .leftJoin(assignedVet, eq(assignedVet.id, conversations.assignedVetUserId))
      .$dynamic();
  }

  async list(
    clinicId: string,
    viewerUserId: string,
    filters: ConversationFilters,
  ): Promise<ConversationRow[]> {
    return this.select(viewerUserId)
      .where(filtersOf(clinicId, viewerUserId, filters))
      .orderBy(desc(conversations.lastMessageAt))
      .limit(500);
  }

  async find(clinicId: string, id: string, viewerUserId: string): Promise<ConversationRow | undefined> {
    const [row] = await this.select(viewerUserId)
      .where(inClinic(conversations, clinicId, eq(conversations.id, id)))
      .limit(1);
    return row;
  }

  async messages(clinicId: string, conversationId: string): Promise<MessageRow[]> {
    return this.db
      .select({
        message: messages,
        authorDisplayName: users.displayName,
        authorRole: users.role,
        attachment: {
          id: messageAttachments.id,
          width: messageAttachments.width,
          height: messageAttachments.height,
        },
      })
      .from(messages)
      .innerJoin(users, eq(users.id, messages.authorUserId))
      .leftJoin(messageAttachments, eq(messageAttachments.messageId, messages.id))
      .where(inClinic(messages, clinicId, eq(messages.conversationId, conversationId)))
      .orderBy(asc(messages.createdAt));
  }

  async start(
    conversation: NewConversation,
    first: Omit<NewMessage, 'conversationId'>,
  ): Promise<Conversation> {
    return this.db.transaction(async (tx) => {
      const created = firstRow(
        await tx.insert(conversations).values(conversation).returning(),
        'conversations',
      );
      await tx.insert(messages).values({ ...first, conversationId: created.id });
      return created;
    });
  }

  async addMessage(message: NewMessage, attachment?: NewAttachment): Promise<Message> {
    return this.db.transaction(async (tx) => {
      const created = firstRow(await tx.insert(messages).values(message).returning(), 'messages');
      if (attachment)
        await tx.insert(messageAttachments).values({
          ...attachment,
          messageId: created.id,
          conversationId: created.conversationId,
          clinicId: created.clinicId,
        });
      await tx
        .update(conversations)
        .set({ lastMessageAt: created.createdAt, status: 'open' })
        .where(eq(conversations.id, message.conversationId));
      return created;
    });
  }

  async update(
    clinicId: string,
    id: string,
    patch: Partial<Pick<Conversation, 'status' | 'assignedVetUserId' | 'triage'>>,
  ): Promise<Conversation | undefined> {
    const [updated] = await this.db
      .update(conversations)
      .set(patch)
      .where(inClinic(conversations, clinicId, eq(conversations.id, id)))
      .returning();
    return updated;
  }

  async attachment(
    clinicId: string,
    conversationId: string,
    id: string,
  ): Promise<MessageAttachment | undefined> {
    const [row] = await this.db
      .select()
      .from(messageAttachments)
      .where(
        and(
          eq(messageAttachments.clinicId, clinicId),
          eq(messageAttachments.conversationId, conversationId),
          eq(messageAttachments.id, id),
        ),
      );
    return row;
  }

  async otherSideReadAt(
    conversationId: string,
    ownerUserId: string,
    viewerIsOwner: boolean,
  ): Promise<Date | null> {
    const [row] = await this.db
      .select({ at: sql<Date | null>`max(${conversationReads.lastReadAt})` })
      .from(conversationReads)
      .where(
        and(
          eq(conversationReads.conversationId, conversationId),
          viewerIsOwner
            ? ne(conversationReads.userId, ownerUserId)
            : eq(conversationReads.userId, ownerUserId),
        ),
      );
    return row?.at ? new Date(row.at) : null;
  }

  async markDelivered(conversationIds: string[], userId: string, at: Date): Promise<void> {
    if (conversationIds.length === 0) return;
    await this.db
      .insert(conversationDeliveries)
      .values(conversationIds.map((conversationId) => ({ conversationId, userId, deliveredAt: at })))
      .onConflictDoUpdate({
        target: [conversationDeliveries.conversationId, conversationDeliveries.userId],
        set: { deliveredAt: sql`greatest(${conversationDeliveries.deliveredAt}, excluded.delivered_at)` },
      });
  }

  async otherSideDeliveredAt(
    conversationId: string,
    ownerUserId: string,
    viewerIsOwner: boolean,
  ): Promise<Date | null> {
    const [row] = await this.db
      .select({ at: sql<Date | null>`max(${conversationDeliveries.deliveredAt})` })
      .from(conversationDeliveries)
      .where(
        and(
          eq(conversationDeliveries.conversationId, conversationId),
          viewerIsOwner
            ? ne(conversationDeliveries.userId, ownerUserId)
            : eq(conversationDeliveries.userId, ownerUserId),
        ),
      );
    return row?.at ? new Date(row.at) : null;
  }

  async findMessage(
    clinicId: string,
    conversationId: string,
    messageId: string,
  ): Promise<Message | undefined> {
    const [row] = await this.db
      .select()
      .from(messages)
      .where(
        inClinic(
          messages,
          clinicId,
          and(eq(messages.conversationId, conversationId), eq(messages.id, messageId)),
        ),
      )
      .limit(1);
    return row;
  }

  async editMessage(messageId: string, body: string, at: Date): Promise<void> {
    await this.db.update(messages).set({ body, editedAt: at }).where(eq(messages.id, messageId));
  }

  async deleteMessage(messageId: string, at: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(messageAttachments).where(eq(messageAttachments.messageId, messageId));
      await tx.update(messages).set({ body: '', deletedAt: at }).where(eq(messages.id, messageId));
    });
  }

  async markRead(conversationId: string, userId: string, at: Date): Promise<void> {
    await this.db
      .insert(conversationReads)
      .values({ conversationId, userId, lastReadAt: at })
      .onConflictDoUpdate({
        target: [conversationReads.conversationId, conversationReads.userId],
        set: { lastReadAt: sql`greatest(${conversationReads.lastReadAt}, excluded.last_read_at)` },
      });
  }

  async unreadCount(clinicId: string, viewerUserId: string, ownerId?: string): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(conversations)
      .where(filtersOf(clinicId, viewerUserId, { unreadOnly: true, ...(ownerId ? { ownerId } : {}) }));
    return row?.count ?? 0;
  }
}
