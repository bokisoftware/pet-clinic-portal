import type {
  ConversationFilters,
  ConversationRow,
  ConversationsRepo,
  MessageRow,
  NewAttachment,
} from '../../src/features/messaging/conversations.repository.js';
import type {
  Conversation,
  Message,
  MessageAttachment,
  NewConversation,
  NewMessage,
} from '../../src/db/schema/messaging.js';
import { baseRow } from './ids.js';
import type { FakeOwnersRepository } from './owners.repository.js';
import type { FakePetsRepository } from './pets.repository.js';
import type { FakeUsersRepository } from './users.repository.js';

type Lookups = { owners: FakeOwnersRepository; pets: FakePetsRepository; users: FakeUsersRepository };
type Read = { conversationId: string; userId: string; at: Date };

export class FakeConversationsRepository implements ConversationsRepo {
  rows: Conversation[] = [];
  messageRows: Message[] = [];
  attachments: MessageAttachment[] = [];
  reads: Read[] = [];

  constructor(private readonly lookups: Lookups) {}

  private row(conversation: Conversation, viewerUserId: string): ConversationRow {
    const owner = this.lookups.owners.rows.find((o) => o.id === conversation.ownerId);
    const ownerUser = owner ? this.lookups.users.rows.find((u) => u.id === owner.userId) : undefined;
    const pet = conversation.petId
      ? this.lookups.pets.rows.find((p) => p.id === conversation.petId)
      : undefined;
    const vet = conversation.assignedVetUserId
      ? this.lookups.users.rows.find((u) => u.id === conversation.assignedVetUserId)
      : undefined;
    const thread = this.messageRows
      .filter((m) => m.conversationId === conversation.id)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const last = thread.at(-1);
    const readAt = this.reads.find(
      (r) => r.conversationId === conversation.id && r.userId === viewerUserId,
    )?.at;
    return {
      conversation,
      ownerDisplayName: ownerUser?.displayName ?? 'Owner',
      ownerUserId: owner?.userId ?? '',
      petName: pet?.name ?? null,
      assignedVetName: vet?.displayName ?? null,
      lastMessageBody: last?.body ?? '',
      lastMessageAuthorUserId: last?.authorUserId ?? null,
      unread: thread.some((m) => m.authorUserId !== viewerUserId && (!readAt || m.createdAt > readAt)),
    };
  }

  async list(
    clinicId: string,
    viewerUserId: string,
    filters: ConversationFilters,
  ): Promise<ConversationRow[]> {
    return this.rows
      .filter((c) => c.clinicId === clinicId)
      .filter((c) => !filters.status || c.status === filters.status)
      .filter((c) => !filters.ownerId || c.ownerId === filters.ownerId)
      .filter((c) => !filters.assignedVetUserId || c.assignedVetUserId === filters.assignedVetUserId)
      .map((c) => this.row(c, viewerUserId))
      .filter((r) => !filters.unreadOnly || r.unread)
      .sort((a, b) => b.conversation.lastMessageAt.getTime() - a.conversation.lastMessageAt.getTime());
  }

  async find(clinicId: string, id: string, viewerUserId: string): Promise<ConversationRow | undefined> {
    const found = this.rows.find((c) => c.clinicId === clinicId && c.id === id);
    return found ? this.row(found, viewerUserId) : undefined;
  }

  async messages(clinicId: string, conversationId: string): Promise<MessageRow[]> {
    return this.messageRows
      .filter((m) => m.clinicId === clinicId && m.conversationId === conversationId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((message) => {
        const author = this.lookups.users.rows.find((u) => u.id === message.authorUserId);
        const attachment = this.attachments.find((a) => a.messageId === message.id);
        return {
          message,
          authorDisplayName: author?.displayName ?? 'Someone',
          authorRole: author?.role ?? 'owner',
          attachment: attachment
            ? { id: attachment.id, width: attachment.width, height: attachment.height }
            : null,
        };
      });
  }

  async start(
    conversation: NewConversation,
    first: Omit<NewMessage, 'conversationId'>,
  ): Promise<Conversation> {
    const base = baseRow();
    const created: Conversation = {
      id: conversation.id ?? base.id,
      clinicId: conversation.clinicId,
      ownerId: conversation.ownerId,
      petId: conversation.petId ?? null,
      subject: conversation.subject,
      status: conversation.status ?? 'open',
      assignedVetUserId: conversation.assignedVetUserId ?? null,
      lastMessageAt: conversation.lastMessageAt ?? base.createdAt,
      triage: conversation.triage ?? null,
      createdAt: conversation.createdAt ?? base.createdAt,
      updatedAt: conversation.updatedAt ?? base.updatedAt,
    };
    this.rows.push(created);
    await this.addMessage({ ...first, conversationId: created.id });
    return created;
  }

  async addMessage(message: NewMessage, attachment?: NewAttachment): Promise<Message> {
    const base = baseRow();
    const created: Message = {
      id: message.id ?? base.id,
      conversationId: message.conversationId,
      clinicId: message.clinicId,
      authorUserId: message.authorUserId,
      body: message.body,
      editedAt: null,
      deletedAt: null,
      createdAt: message.createdAt ?? base.createdAt,
      updatedAt: message.updatedAt ?? base.updatedAt,
    };
    this.messageRows.push(created);
    if (attachment)
      this.attachments.push({
        ...attachment,
        id: baseRow().id,
        messageId: created.id,
        conversationId: created.conversationId,
        clinicId: created.clinicId,
        createdAt: created.createdAt,
      });
    const conversation = this.rows.find((c) => c.id === message.conversationId);
    if (conversation) {
      conversation.lastMessageAt = created.createdAt;
      conversation.status = 'open';
    }
    return created;
  }

  async attachment(
    clinicId: string,
    conversationId: string,
    id: string,
  ): Promise<MessageAttachment | undefined> {
    return this.attachments.find(
      (a) => a.clinicId === clinicId && a.conversationId === conversationId && a.id === id,
    );
  }

  async otherSideReadAt(
    conversationId: string,
    ownerUserId: string,
    viewerIsOwner: boolean,
  ): Promise<Date | null> {
    const times = this.reads
      .filter((r) => r.conversationId === conversationId)
      .filter((r) => (viewerIsOwner ? r.userId !== ownerUserId : r.userId === ownerUserId))
      .map((r) => r.at.getTime());
    return times.length ? new Date(Math.max(...times)) : null;
  }

  async update(
    clinicId: string,
    id: string,
    patch: Partial<Pick<Conversation, 'status' | 'assignedVetUserId' | 'triage'>>,
  ): Promise<Conversation | undefined> {
    const conversation = this.rows.find((c) => c.clinicId === clinicId && c.id === id);
    if (!conversation) return undefined;
    Object.assign(conversation, patch);
    return conversation;
  }

  deliveries: { conversationId: string; userId: string; at: Date }[] = [];

  async markDelivered(conversationIds: string[], userId: string, at: Date): Promise<void> {
    for (const conversationId of conversationIds) {
      const existing = this.deliveries.find(
        (d) => d.conversationId === conversationId && d.userId === userId,
      );
      if (!existing) this.deliveries.push({ conversationId, userId, at });
      else if (at > existing.at) existing.at = at;
    }
  }

  async otherSideDeliveredAt(
    conversationId: string,
    ownerUserId: string,
    viewerIsOwner: boolean,
  ): Promise<Date | null> {
    const times = this.deliveries
      .filter((d) => d.conversationId === conversationId)
      .filter((d) => (viewerIsOwner ? d.userId !== ownerUserId : d.userId === ownerUserId))
      .map((d) => d.at.getTime());
    return times.length ? new Date(Math.max(...times)) : null;
  }

  async findMessage(
    clinicId: string,
    conversationId: string,
    messageId: string,
  ): Promise<Message | undefined> {
    return this.messageRows.find(
      (m) => m.clinicId === clinicId && m.conversationId === conversationId && m.id === messageId,
    );
  }

  async editMessage(messageId: string, body: string, at: Date): Promise<void> {
    const message = this.messageRows.find((m) => m.id === messageId);
    if (message) Object.assign(message, { body, editedAt: at });
  }

  async deleteMessage(messageId: string, at: Date): Promise<void> {
    const message = this.messageRows.find((m) => m.id === messageId);
    if (message) Object.assign(message, { body: '', deletedAt: at });
    this.attachments = this.attachments.filter((a) => a.messageId !== messageId);
  }

  async markRead(conversationId: string, userId: string, at: Date): Promise<void> {
    const existing = this.reads.find((r) => r.conversationId === conversationId && r.userId === userId);
    if (!existing) this.reads.push({ conversationId, userId, at });
    else if (at > existing.at) existing.at = at;
  }

  async unreadCount(clinicId: string, viewerUserId: string, ownerId?: string): Promise<number> {
    return (await this.list(clinicId, viewerUserId, { unreadOnly: true, ...(ownerId ? { ownerId } : {}) }))
      .length;
  }
}
