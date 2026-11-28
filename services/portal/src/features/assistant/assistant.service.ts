import type { HitStore } from '../../common/limits/sliding-window.js';
import { requireOwner, type Actor } from '../../common/auth/actor.js';
import { AssistantAgent, type ConversationTurn } from './agents/assistant.agent.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import { retrieve, type RetrievalSources } from '../../common/ai/retrieval.js';
import { NO_INVOICES, type InvoiceSource } from '../../common/clients/billing-client.js';
import { errorMessage, ForbiddenError, NotFoundError, RateLimitError } from '../../common/http/errors.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import { recordCitationLabel } from '../../common/notify-text.js';
import { utcDateIso, zonedDateIso, type Clock } from '../../common/time.js';
import type {
  AssistantConversationsRepo,
  AssistantConversationSummary,
} from './assistant-conversations.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { KnowledgeRepo } from '../admin/knowledge.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { RecordsRepo } from '../records/records.repository.js';
import type { AssistantConversation, AssistantMessage } from '../../db/schema/assistant.js';
import type { Owner } from '../../db/schema/owners.js';
import type { Pet } from '../../db/schema/pets.js';
import type { CitationSchema, AskResponse } from './assistant.schema.js';
import type { Static } from '@sinclair/typebox';

export type Citation = Static<typeof CitationSchema>;
export type AssistantAnswer = Omit<Static<typeof AskResponse>, 'conversationId' | 'title'>;
export type AssistantReply = AssistantAnswer & { conversationId: string; title: string };
export type AssistantConversationView = AssistantConversationSummary;
export type AssistantMessageView = AssistantMessage;
export type AssistantThread = { conversation: AssistantConversation; messages: AssistantMessage[] };

export const TITLE_LENGTH = 80;

const RETRIEVED_PASSAGES = 5;
const SUGGESTED_VISIT_MINUTES = 30;

export type AssistantDeps = {
  pets: PetsRepo;
  owners: OwnersRepo;
  conversations: AssistantConversationsRepo;
  records: RecordsRepo;
  knowledge: KnowledgeRepo;
  clinics: ClinicsRepo;
  provider: ModelProvider;
  clock: Clock;
  dailyLimit: number;
  rateLimits?: HitStore;
  invoices?: InvoiceSource;
  log?: WarnLogger;
};

const QUOTA_BUCKET = 'assistant';

export class AssistantService {
  private readonly invoices: InvoiceSource;
  private readonly log: WarnLogger;
  private readonly agent: AssistantAgent;
  private readonly usage = new Map<string, number>();

  constructor(private readonly deps: AssistantDeps) {
    this.invoices = deps.invoices ?? NO_INVOICES;
    this.log = deps.log ?? silentLogger;
    this.agent = new AssistantAgent(deps.provider);
  }

  async ask(
    actor: Actor,
    petId: string | null,
    question: string,
    conversationId?: string,
  ): Promise<AssistantReply> {
    const owner = await requireOwner(this.deps.owners, actor);
    const pet = petId ? await this.ownPet(owner, petId) : null;
    const existing = conversationId ? await this.ownConversation(owner, conversationId) : undefined;
    if (existing && existing.petId !== (pet?.id ?? null)) throw new NotFoundError('Conversation not found');
    const history = existing ? turnsOf(await this.deps.conversations.messages(existing.id)) : [];
    const askedAt = existing ? after(existing.updatedAt, this.deps.clock.now()) : this.deps.clock.now();
    const quotaKey = await this.reserveQuota(owner.id);
    const answer = await this.answerFor({ owner, pet, question, history }, quotaKey);
    const saved = await this.deps.conversations.addTurn(
      existing
        ? existing.id
        : { clinicId: owner.clinicId, ownerId: owner.id, petId: pet?.id ?? null, title: titleOf(question) },
      {
        question: { content: question, citations: [], createdAt: askedAt },
        answer: {
          content: answer.answer,
          citations: answer.citations,
          suggestedAppointment: answer.suggestedAppointment ?? null,
          createdAt: after(askedAt, this.deps.clock.now()),
        },
      },
    );
    if (!saved) {
      this.release(quotaKey);
      throw new NotFoundError('Conversation not found');
    }
    await this.settle(quotaKey, owner.id);
    return { ...answer, conversationId: saved.conversation.id, title: saved.conversation.title };
  }

  async list(actor: Actor, petId?: string): Promise<AssistantConversationSummary[]> {
    const owner = await requireOwner(this.deps.owners, actor);
    return this.deps.conversations.list(owner.clinicId, owner.id, petId);
  }

  async conversation(actor: Actor, id: string): Promise<AssistantThread> {
    const owner = await requireOwner(this.deps.owners, actor);
    const conversation = await this.ownConversation(owner, id);
    return { conversation, messages: await this.deps.conversations.messages(conversation.id) };
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const owner = await requireOwner(this.deps.owners, actor);
    if (!(await this.deps.conversations.delete(owner.clinicId, owner.id, id)))
      throw new NotFoundError('Conversation not found');
  }

  private async settle(quotaKey: string, ownerId: string): Promise<void> {
    if (!this.deps.rateLimits) return;
    await this.deps.rateLimits.add(QUOTA_BUCKET, ownerId, this.deps.clock.now());
    this.release(quotaKey);
  }

  private release(quotaKey: string): void {
    this.usage.set(quotaKey, Math.max(0, (this.usage.get(quotaKey) ?? 1) - 1));
  }

  private async answerFor(
    asked: { owner: Owner; pet: Pet | null; question: string; history: ConversationTurn[] },
    quotaKey: string,
  ): Promise<AssistantAnswer> {
    const { owner, pet, question, history } = asked;
    try {
      return pet
        ? await this.answer(pet, owner.clinicId, question, history)
        : await this.answerGenerally(owner, question, history);
    } catch (error) {
      this.release(quotaKey);
      throw error;
    }
  }

  private async ownPet(owner: Owner, petId: string): Promise<Pet> {
    const pet = await this.deps.pets.findById(owner.clinicId, petId);
    if (!pet) throw new NotFoundError('Pet not found');
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner');
    return pet;
  }

  private async ownConversation(owner: Owner, id: string): Promise<AssistantConversation> {
    const conversation = await this.deps.conversations.find(owner.clinicId, owner.id, id);
    if (!conversation) throw new NotFoundError('Conversation not found');
    return conversation;
  }

  private async answerGenerally(
    owner: Owner,
    question: string,
    history: ConversationTurn[],
  ): Promise<AssistantAnswer> {
    const clinic = await this.deps.clinics.findById(owner.clinicId);
    const pets = await this.deps.pets.listByOwner(owner.clinicId, owner.id);
    const sources: RetrievalSources = {
      searchKnowledge: (_scope, embedding, limit) =>
        this.deps.knowledge.searchChunks(owner.clinicId, null, embedding, limit),
      recentRecords: () => Promise.resolve([]),
    };
    const context = await retrieve(
      this.deps.provider,
      sources,
      { ownerId: owner.id, petId: '', question, limit: RETRIEVED_PASSAGES },
      (stage, error) =>
        this.log.warn({ err: errorMessage(error), stage }, 'assistant retrieval fell back without the model'),
    );
    const result = await this.agent.run({
      question,
      history,
      petName: pets.map((pet) => pet.name).join(' and ') || 'their pet',
      species: [...new Set(pets.map((pet) => pet.species))].join(' and ') || 'pet',
      clinicName: clinic?.name ?? 'your clinic',
      today: zonedDateIso(this.deps.clock.now(), clinic?.timezone ?? 'UTC'),
      chunks: context.chunks,
      records: [],
      invoices: [],
    });
    const citations: Citation[] = [];
    for (const citation of result.citations) {
      const hit = context.chunks.find((chunk) => chunk.articleId === citation.articleId);
      if (hit && !citations.some((existing) => existing.articleId === hit.articleId))
        citations.push({ articleId: hit.articleId, label: hit.title });
    }
    const reply: AssistantAnswer = { answer: result.answer, citations };
    if (result.suggestBooking)
      reply.suggestedAppointment = {
        urgency: result.urgency ?? 'routine',
        durationMinutes: SUGGESTED_VISIT_MINUTES,
      };
    return reply;
  }

  private async answer(
    pet: Pet,
    clinicId: string,
    question: string,
    history: ConversationTurn[],
  ): Promise<AssistantAnswer> {
    const clinic = await this.deps.clinics.findById(clinicId);
    const timeZone = clinic?.timezone ?? 'UTC';
    const sources: RetrievalSources = {
      searchKnowledge: (_scope, embedding, limit) =>
        this.deps.knowledge.searchChunks(pet.clinicId, pet.species, embedding, limit),
      recentRecords: async (_scope, limit) => {
        const rows = await this.deps.records.listByPet(pet.clinicId, pet.id, limit);
        return rows.map((row) => ({
          id: row.id,
          kind: row.kind,
          occurredAt: row.occurredAt.toISOString(),
          data: row.data,
          summary: row.summary,
        }));
      },
    };
    const context = await retrieve(
      this.deps.provider,
      sources,
      {
        ownerId: pet.ownerId,
        petId: pet.id,
        question,
        limit: RETRIEVED_PASSAGES,
      },
      (stage, error) =>
        this.log.warn({ err: errorMessage(error), stage }, 'assistant retrieval fell back without the model'),
    );
    const invoices = await this.invoices.recentForPet(pet.id);
    const result = await this.agent.run({
      question,
      history,
      petName: pet.name,
      species: pet.species,
      clinicName: clinic?.name ?? 'your clinic',
      today: zonedDateIso(this.deps.clock.now(), timeZone),
      chunks: context.chunks,
      records: context.records,
      invoices,
    });

    const citations: Citation[] = [];
    for (const citation of result.citations) {
      if (citation.articleId) {
        const hit = context.chunks.find((chunk) => chunk.articleId === citation.articleId);
        if (hit && !citations.some((existing) => existing.articleId === citation.articleId))
          citations.push({ articleId: citation.articleId, label: hit.title });
      } else if (citation.recordId) {
        const record = context.records.find((row) => row.id === citation.recordId);
        if (record && !citations.some((existing) => existing.recordId === citation.recordId))
          citations.push({
            recordId: citation.recordId,
            label: recordCitationLabel(record.kind, new Date(record.occurredAt), timeZone),
          });
      }
    }
    const reply: AssistantAnswer = { answer: result.answer, citations };
    if (result.suggestBooking)
      reply.suggestedAppointment = {
        urgency: result.urgency ?? 'routine',
        durationMinutes: SUGGESTED_VISIT_MINUTES,
      };
    return reply;
  }

  private async reserveQuota(ownerId: string): Promise<string> {
    const now = this.deps.clock.now();
    const today = utcDateIso(now);
    for (const key of this.usage.keys()) if (!key.endsWith(today)) this.usage.delete(key);
    const key = `${ownerId}:${today}`;
    const stored = this.deps.rateLimits
      ? await this.deps.rateLimits.count(QUOTA_BUCKET, ownerId, new Date(`${today}T00:00:00Z`))
      : 0;
    const used = stored + (this.usage.get(key) ?? 0);
    if (used >= this.deps.dailyLimit)
      throw new RateLimitError(`You have reached today's limit of ${this.deps.dailyLimit} questions`);
    this.usage.set(key, (this.usage.get(key) ?? 0) + 1);
    return key;
  }
}

function titleOf(question: string): string {
  return question.trim().replace(/\s+/g, ' ').slice(0, TITLE_LENGTH).trimEnd();
}

function after(previous: Date, now: Date): Date {
  return new Date(Math.max(now.getTime(), previous.getTime() + 1));
}

export function turnsOf(messages: AssistantMessage[]): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  let question: string | undefined;
  for (const message of messages) {
    if (message.role === 'user') question = message.content;
    else if (question !== undefined) {
      turns.push({ question, answer: message.content });
      question = undefined;
    }
  }
  return turns;
}
