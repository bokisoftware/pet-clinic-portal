import { type Actor, clinicFor, requireOwner } from '../../common/auth/actor.js';
import { InboxTriageAgent } from './agents/inbox-triage.agent.js';
import { QuickRepliesAgent } from './agents/quick-replies.agent.js';
import { ReplyAgent } from './agents/reply.agent.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import {
  ConflictError,
  errorMessage,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type FieldError,
} from '../../common/http/errors.js';
import { reencodeImage, requireImage } from '../../common/http/image.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import type { NotificationPublisher } from '../../common/realtime/publisher.js';
import { messagePreview, messageReceivedText } from '../../common/notify-text.js';
import { ageInYears, utcDateIso, type Clock } from '../../common/time.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type {
  ConversationFilters,
  ConversationRow,
  ConversationsRepo,
  MessageRow,
} from './conversations.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { RecordsRepo } from '../records/records.repository.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { ConversationStatus } from '../../db/schema/messaging.js';
import type { Owner } from '../../db/schema/owners.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { StartConversationBody, UpdateConversationBody } from './messaging.schema.js';
import type { Static } from '@sinclair/typebox';

export type ConversationView = ConversationRow;
export type MessageView = MessageRow;
export type ConversationDetail = {
  conversation: ConversationView;
  messages: MessageView[];
  otherReadAt: Date | null;
  otherDeliveredAt: Date | null;
};
export type ImageUpload = { data: Buffer };
export type AttachmentFile = { contentType: string; byteSize: number; data: Buffer };

export type StartConversationInput = Static<typeof StartConversationBody>;
export type ConversationPatch = Static<typeof UpdateConversationBody>;
export type InboxFilters = { status?: ConversationStatus; mine?: boolean; unread?: boolean };

export const MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000;
const DRAFT_RECORDS = 15;
const TRIAGE_RECORDS = 5;
const TRIAGE_MESSAGES = 6;

type ThreadContext = {
  pet: { name: string; species: string; ageYears: number | null } | null;
  records: { kind: string; occurredAt: string; data: unknown }[];
  messages: { from: 'owner' | 'clinic'; author: string; at: string; body: string }[];
};

type Scope = { clinicId: string; owner: Owner | null };

export type MessagingDeps = {
  conversations: ConversationsRepo;
  owners: OwnersRepo;
  pets: PetsRepo;
  users: UsersRepo;
  clinics: ClinicsRepo;
  records: RecordsRepo;
  notifications: NotificationsService;
  publisher: NotificationPublisher;
  provider: ModelProvider;
  clock: Clock;
  log?: WarnLogger;
};

export class MessagingService {
  private readonly log: WarnLogger;
  private readonly agent: ReplyAgent;
  private readonly triageAgent: InboxTriageAgent;
  private readonly quickRepliesAgent: QuickRepliesAgent;

  constructor(private readonly deps: MessagingDeps) {
    this.log = deps.log ?? silentLogger;
    this.agent = new ReplyAgent(deps.provider);
    this.triageAgent = new InboxTriageAgent(deps.provider);
    this.quickRepliesAgent = new QuickRepliesAgent(deps.provider);
  }

  async list(actor: Actor, filters: InboxFilters): Promise<ConversationView[]> {
    const scope = await this.scope(actor);
    const repoFilters: ConversationFilters = {};
    if (filters.status) repoFilters.status = filters.status;
    if (filters.unread) repoFilters.unreadOnly = true;
    if (scope.owner) repoFilters.ownerId = scope.owner.id;
    else if (filters.mine) repoFilters.assignedVetUserId = actor.sub;
    const rows = await this.deps.conversations.list(scope.clinicId, actor.sub, repoFilters);
    await this.deps.conversations.markDelivered(
      rows.map((row) => row.conversation.id),
      actor.sub,
      this.deps.clock.now(),
    );
    return rows;
  }

  async unreadCount(actor: Actor): Promise<number> {
    const scope = await this.scope(actor);
    return this.deps.conversations.unreadCount(scope.clinicId, actor.sub, scope.owner?.id);
  }

  async get(actor: Actor, id: string): Promise<ConversationDetail> {
    const scope = await this.scope(actor);
    const conversation = await this.require(scope, actor.sub, id);
    const viewerIsOwner = actor.role === 'owner';
    await this.deps.conversations.markDelivered([id], actor.sub, this.deps.clock.now());
    const [messages, otherReadAt, otherDeliveredAt] = await Promise.all([
      this.deps.conversations.messages(scope.clinicId, id),
      this.deps.conversations.otherSideReadAt(id, conversation.ownerUserId, viewerIsOwner),
      this.deps.conversations.otherSideDeliveredAt(id, conversation.ownerUserId, viewerIsOwner),
    ]);
    return { conversation, messages, otherReadAt, otherDeliveredAt };
  }

  async editMessage(actor: Actor, id: string, messageId: string, body: string): Promise<void> {
    const { scope, conversation, message } = await this.ownMessage(actor, id, messageId);
    const text = body.trim();
    if (!text) throw new ValidationError('Write a message', [{ path: 'body', message: 'Required' }]);
    if (message.body === '') throw new ConflictError('A photo cannot be edited. Delete it and send another.');
    await this.deps.conversations.editMessage(messageId, text, this.deps.clock.now());
    await this.refresh(scope.clinicId, conversation);
  }

  async deleteMessage(actor: Actor, id: string, messageId: string): Promise<void> {
    const { scope, conversation } = await this.ownMessage(actor, id, messageId);
    await this.deps.conversations.deleteMessage(messageId, this.deps.clock.now());
    await this.refresh(scope.clinicId, conversation);
  }

  private async ownMessage(actor: Actor, id: string, messageId: string) {
    const scope = await this.scope(actor);
    const conversation = await this.require(scope, actor.sub, id);
    const message = await this.deps.conversations.findMessage(scope.clinicId, id, messageId);
    if (!message || message.deletedAt) throw new NotFoundError('Message not found');
    if (message.authorUserId !== actor.sub) throw new ForbiddenError('Only the author can change a message');
    if (this.deps.clock.now().getTime() - message.createdAt.getTime() > MESSAGE_EDIT_WINDOW_MS)
      throw new ConflictError('This message can no longer be changed');
    return { scope, conversation, message };
  }

  private async refresh(clinicId: string, conversation: ConversationView): Promise<void> {
    for (const userId of await this.audience(clinicId, conversation))
      this.deps.publisher.publish(userId, 'message:new', { conversationId: conversation.conversation.id });
  }

  async start(actor: Actor, input: StartConversationInput): Promise<ConversationDetail> {
    const scope = await this.scope(actor);
    const subject = input.subject.trim();
    const body = input.body.trim();
    const details: FieldError[] = [];
    if (!subject) details.push({ path: 'subject', message: 'Required' });
    if (!body) details.push({ path: 'body', message: 'Required' });
    if (details.length > 0) throw new ValidationError('Invalid message', details);
    const ownerId = scope.owner ? scope.owner.id : input.ownerId;
    if (!ownerId || !(await this.deps.owners.findById(scope.clinicId, ownerId)))
      throw new ValidationError('Unknown owner', [
        { path: 'ownerId', message: 'Not an owner at this clinic' },
      ]);
    if (input.petId) {
      const pet = await this.deps.pets.findById(scope.clinicId, input.petId);
      if (!pet || pet.ownerId !== ownerId)
        throw new ValidationError('Unknown pet', [{ path: 'petId', message: 'Not a pet of this owner' }]);
    }
    const now = this.deps.clock.now();
    const created = await this.deps.conversations.start(
      {
        clinicId: scope.clinicId,
        ownerId,
        petId: input.petId ?? null,
        subject,
        assignedVetUserId: scope.owner ? null : actor.sub,
        lastMessageAt: now,
      },
      { clinicId: scope.clinicId, authorUserId: actor.sub, body, createdAt: now },
    );
    await this.deps.conversations.markRead(created.id, actor.sub, now);
    const detail = await this.get(actor, created.id);
    await this.announce(scope.clinicId, detail.conversation, actor, body);
    this.scheduleTriage(actor, detail.conversation);
    return detail;
  }

  async reply(actor: Actor, id: string, body: string): Promise<MessageView[]> {
    const scope = await this.scope(actor);
    const conversation = await this.require(scope, actor.sub, id);
    const text = body.trim();
    if (!text) throw new ValidationError('Invalid message', [{ path: 'body', message: 'Required' }]);
    const now = this.deps.clock.now();
    await this.deps.conversations.addMessage({
      conversationId: id,
      clinicId: scope.clinicId,
      authorUserId: actor.sub,
      body: text,
      createdAt: now,
    });
    await this.deps.conversations.markRead(id, actor.sub, now);
    await this.announce(scope.clinicId, conversation, actor, text);
    this.scheduleTriage(actor, conversation);
    return this.deps.conversations.messages(scope.clinicId, id);
  }

  async sendImage(actor: Actor, id: string, upload: ImageUpload): Promise<MessageView[]> {
    const scope = await this.scope(actor);
    const conversation = await this.require(scope, actor.sub, id);
    requireImage(upload.data);
    let image;
    try {
      image = await reencodeImage(upload.data);
    } catch {
      throw new ValidationError('Unreadable image', [
        { path: 'file', message: 'The image could not be read' },
      ]);
    }
    const now = this.deps.clock.now();
    await this.deps.conversations.addMessage(
      { conversationId: id, clinicId: scope.clinicId, authorUserId: actor.sub, body: '', createdAt: now },
      {
        contentType: image.contentType,
        width: image.width,
        height: image.height,
        byteSize: image.data.length,
        data: image.data,
      },
    );
    await this.deps.conversations.markRead(id, actor.sub, now);
    await this.announce(scope.clinicId, conversation, actor, 'Sent a photo');
    return this.deps.conversations.messages(scope.clinicId, id);
  }

  async attachment(actor: Actor, id: string, attachmentId: string): Promise<AttachmentFile> {
    const scope = await this.scope(actor);
    await this.require(scope, actor.sub, id);
    const file = await this.deps.conversations.attachment(scope.clinicId, id, attachmentId);
    if (!file) throw new NotFoundError('Attachment not found');
    return { contentType: file.contentType, byteSize: file.byteSize, data: file.data };
  }

  private scheduleTriage(author: Actor, conversation: ConversationView): void {
    if (author.role !== 'owner') return;
    void this.triageIfOn(conversation).catch((error: unknown) =>
      this.log.warn({ err: errorMessage(error) }, 'inbox triage failed'),
    );
  }

  private async triageIfOn(conversation: ConversationView): Promise<void> {
    const clinic = await this.deps.clinics.findById(conversation.conversation.clinicId);
    if (clinic?.aiOff.includes('message_triage')) return;
    await this.triage(conversation);
  }

  private async triage(conversation: ConversationView): Promise<void> {
    const { clinicId, id } = conversation.conversation;
    const messages = await this.deps.conversations.messages(clinicId, id);
    const context = await this.threadContext(conversation, messages.slice(-TRIAGE_MESSAGES), TRIAGE_RECORDS);
    const triage = await this.triageAgent.run(context);
    await this.deps.conversations.update(clinicId, id, { triage });
    for (const vet of await this.deps.users.listActiveVets(clinicId))
      this.deps.publisher.publish(vet.id, 'message:new', { conversationId: id });
  }

  async quickReplies(actor: Actor, id: string): Promise<string[]> {
    const { conversation, messages } = await this.get(actor, id);
    const context = await this.threadContext(conversation, messages.slice(-TRIAGE_MESSAGES), TRIAGE_RECORDS);
    return this.quickRepliesAgent.run({ viewer: actor.role === 'owner' ? 'owner' : 'vet', ...context });
  }

  async markRead(actor: Actor, id: string): Promise<void> {
    const scope = await this.scope(actor);
    const conversation = await this.require(scope, actor.sub, id);
    await this.deps.conversations.markRead(id, actor.sub, this.deps.clock.now());
    for (const userId of await this.audience(scope.clinicId, conversation))
      this.deps.publisher.publish(userId, 'message:new', { conversationId: id });
  }

  async update(actor: Actor, id: string, patch: ConversationPatch): Promise<ConversationView> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff change a conversation');
    const scope = await this.scope(actor);
    await this.require(scope, actor.sub, id);
    if (patch.assignedVetUserId) {
      const vet = await this.deps.users.findVet(scope.clinicId, patch.assignedVetUserId);
      if (!vet || !vet.isActive)
        throw new ValidationError('Unknown vet', [
          { path: 'assignedVetUserId', message: 'Not an active vet here' },
        ]);
    }
    const changes: { status?: ConversationStatus; assignedVetUserId?: string | null } = {};
    if (patch.status) changes.status = patch.status;
    if (patch.assignedVetUserId !== undefined) changes.assignedVetUserId = patch.assignedVetUserId;
    await this.deps.conversations.update(scope.clinicId, id, changes);
    return this.require(scope, actor.sub, id);
  }

  async draftReply(actor: Actor, id: string): Promise<string> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff draft replies');
    const { conversation, messages } = await this.get(actor, id);
    const [clinic, vet] = await Promise.all([
      this.deps.clinics.findById(conversation.conversation.clinicId),
      this.deps.users.findById(actor.sub),
    ]);
    return this.agent.draft({
      clinicName: clinic?.name ?? 'the clinic',
      vetName: vet?.displayName ?? 'the vet',
      ...(await this.threadContext(conversation, messages, DRAFT_RECORDS)),
    });
  }

  private async threadContext(
    conversation: ConversationView,
    messages: MessageView[],
    recordLimit: number,
  ): Promise<ThreadContext> {
    const { clinicId, petId } = conversation.conversation;
    const pet = petId ? await this.deps.pets.findById(clinicId, petId) : undefined;
    const records = pet ? await this.deps.records.listByPet(pet.clinicId, pet.id, recordLimit) : [];
    return {
      pet: pet
        ? { name: pet.name, species: pet.species, ageYears: ageInYears(pet.birthDate, this.deps.clock.now()) }
        : null,
      records: records.map((record) => ({
        kind: record.kind,
        occurredAt: utcDateIso(record.occurredAt),
        data: record.data,
      })),
      messages: messages.map((message) => ({
        from: message.authorRole === 'owner' ? 'owner' : 'clinic',
        author: message.authorDisplayName,
        at: message.message.createdAt.toISOString(),
        body: message.message.body,
      })),
    };
  }

  private async scope(actor: Actor): Promise<Scope> {
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.deps.owners, actor);
      return { clinicId: owner.clinicId, owner };
    }
    if (actor.role !== 'vet') throw new ForbiddenError('Messages are between owners and their clinic');
    return { clinicId: clinicFor(actor, undefined), owner: null };
  }

  private async require(scope: Scope, viewerUserId: string, id: string): Promise<ConversationView> {
    const conversation = await this.deps.conversations.find(scope.clinicId, id, viewerUserId);
    if (!conversation) throw new NotFoundError('Conversation not found');
    if (scope.owner && conversation.conversation.ownerId !== scope.owner.id)
      throw new NotFoundError('Conversation not found');
    return conversation;
  }

  private async audience(clinicId: string, conversation: ConversationView): Promise<Set<string>> {
    const vets = await this.deps.users.listActiveVets(clinicId);
    return new Set([conversation.ownerUserId, ...vets.map((vet) => vet.id)]);
  }

  private async recipients(clinicId: string, conversation: ConversationView, author: Actor) {
    if (author.role !== 'owner') return [conversation.ownerUserId];
    const assigned = conversation.conversation.assignedVetUserId;
    if (assigned) return [assigned];
    return (await this.deps.users.listActiveVets(clinicId)).map((vet) => vet.id);
  }

  private async announce(clinicId: string, conversation: ConversationView, author: Actor, body: string) {
    for (const userId of await this.audience(clinicId, conversation))
      this.deps.publisher.publish(userId, 'message:new', { conversationId: conversation.conversation.id });
    const clinic = author.role === 'vet' ? await this.deps.clinics.findById(clinicId) : undefined;
    const text = messageReceivedText({
      fromOwner: author.role === 'owner',
      ownerName: conversation.ownerDisplayName,
      subject: conversation.conversation.subject,
      clinicName: clinic?.name,
      preview: messagePreview(body),
    });
    for (const recipientUserId of await this.recipients(clinicId, conversation, author)) {
      if (recipientUserId === author.sub) continue;
      await this.deps.notifications.notify({
        clinicId,
        recipientUserId,
        kind: 'message.received',
        ...text,
        data: {
          conversationId: conversation.conversation.id,
          ...(conversation.conversation.petId ? { petId: conversation.conversation.petId } : {}),
        },
      });
    }
  }
}
