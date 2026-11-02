import { requireOwner, type Actor } from '../common/actor.js';
import { AssistantAgent, type ConversationTurn } from '../common/ai/agents/assistant.agent.js';
import type { ModelProvider } from '../common/ai/provider.js';
import { retrieve, type RetrievalSources } from '../common/ai/retrieval.js';
import { NO_INVOICES, type InvoiceSource } from '../common/billing-client.js';
import { errorMessage, ForbiddenError, NotFoundError, RateLimitError } from '../common/errors.js';
import { silentLogger, type WarnLogger } from '../common/logger.js';
import { utcDateIso, zonedDateIso, type Clock } from '../common/time.js';
import type {
  AssistantConversationsRepo,
  AssistantConversationSummary,
} from '../domain/repositories/assistant-conversations.repository.js';
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js';
import type { KnowledgeRepo } from '../domain/repositories/knowledge.repository.js';
import type { OwnersRepo } from '../domain/repositories/owners.repository.js';
import type { PetsRepo } from '../domain/repositories/pets.repository.js';
import type { RecordsRepo } from '../domain/repositories/records.repository.js';
import type { AssistantConversation, AssistantMessage } from '../domain/schema/assistant.js';
import type { Owner } from '../domain/schema/owners.js';
import type { Pet } from '../domain/schema/pets.js';
import type { RecordKind } from '../domain/schema/records.js';

export type Citation = { recordId?: string; articleId?: string; label: string };
export type AssistantAnswer = {
  answer: string;
  citations: Citation[];
  suggestedAppointment?: { urgency: 'routine' | 'soon' | 'urgent'; durationMinutes: number };
};
export type AssistantReply = AssistantAnswer & { conversationId: string; title: string };
export type AssistantConversationView = AssistantConversationSummary;
export type AssistantMessageView = AssistantMessage;
export type AssistantThread = { conversation: AssistantConversation; messages: AssistantMessage[] };

export const TITLE_LENGTH = 80;

const RETRIEVED_PASSAGES = 5;
const SUGGESTED_VISIT_MINUTES = 30;

const RECORD_LABEL: Record<string, string> = {
  weight: 'Weight',
  vaccination: 'Vaccination',
  medication: 'Medication',
  visit: 'Visit',
  note: 'Note',
  lab: 'Lab result',
  imaging: 'Imaging',
  procedure: 'Procedure',
  allergy: 'Allergy',
} satisfies Record<RecordKind, string>;

const CITATION_DATE = (timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone });

export class AssistantService {
  private readonly agent: AssistantAgent;
  private readonly usage = new Map<string, number>();

  constructor(
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly conversations: AssistantConversationsRepo,
    private readonly records: RecordsRepo,
    private readonly knowledge: KnowledgeRepo,
    private readonly clinics: ClinicsRepo,
    private readonly provider: ModelProvider,
    private readonly clock: Clock,
    private readonly dailyLimit: number,
    private readonly invoices: InvoiceSource = NO_INVOICES,
    private readonly log: WarnLogger = silentLogger,
  ) {
    this.agent = new AssistantAgent(provider);
  }

  async ask(actor: Actor, petId: string, question: string, conversationId?: string): Promise<AssistantReply> {
    const owner = await requireOwner(this.owners, actor);
    const pet = await this.pets.findById(owner.clinicId, petId);
    if (!pet) throw new NotFoundError('Pet not found');
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner');
    const existing = conversationId ? await this.ownConversation(owner, conversationId) : undefined;
    if (existing && existing.petId !== pet.id) throw new NotFoundError('Conversation not found');
    const history = existing ? turnsOf(await this.conversations.messages(existing.id)) : [];
    const askedAt = existing ? after(existing.updatedAt, this.clock.now()) : this.clock.now();
    const quotaKey = this.reserveQuota(owner.id);
    let answer: AssistantAnswer;
    try {
      answer = await this.answer(pet, owner.clinicId, question, history);
    } catch (error) {
      this.usage.set(quotaKey, Math.max(0, (this.usage.get(quotaKey) ?? 1) - 1));
      throw error;
    }
    const saved = await this.conversations.addTurn(
      existing
        ? existing.id
        : { clinicId: owner.clinicId, ownerId: owner.id, petId: pet.id, title: titleOf(question) },
      {
        question: { content: question, citations: [], createdAt: askedAt },
        answer: {
          content: answer.answer,
          citations: answer.citations,
          suggestedAppointment: answer.suggestedAppointment ?? null,
          createdAt: after(askedAt, this.clock.now()),
        },
      },
    );
    if (!saved) {
      this.usage.set(quotaKey, Math.max(0, (this.usage.get(quotaKey) ?? 1) - 1));
      throw new NotFoundError('Conversation not found');
    }
    return { ...answer, conversationId: saved.conversation.id, title: saved.conversation.title };
  }

  async list(actor: Actor, petId?: string): Promise<AssistantConversationSummary[]> {
    const owner = await requireOwner(this.owners, actor);
    return this.conversations.list(owner.clinicId, owner.id, petId);
  }

  async conversation(actor: Actor, id: string): Promise<AssistantThread> {
    const owner = await requireOwner(this.owners, actor);
    const conversation = await this.ownConversation(owner, id);
    return { conversation, messages: await this.conversations.messages(conversation.id) };
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const owner = await requireOwner(this.owners, actor);
    if (!(await this.conversations.delete(owner.clinicId, owner.id, id)))
      throw new NotFoundError('Conversation not found');
  }

  private async ownConversation(owner: Owner, id: string): Promise<AssistantConversation> {
    const conversation = await this.conversations.find(owner.clinicId, owner.id, id);
    if (!conversation) throw new NotFoundError('Conversation not found');
    return conversation;
  }

  private async answer(
    pet: Pet,
    clinicId: string,
    question: string,
    history: ConversationTurn[],
  ): Promise<AssistantAnswer> {
    const clinic = await this.clinics.findById(clinicId);
    const timeZone = clinic?.timezone ?? 'UTC';
    const sources: RetrievalSources = {
      searchKnowledge: (_scope, embedding, limit) =>
        this.knowledge.searchChunks(pet.clinicId, pet.species, embedding, limit),
      recentRecords: async (_scope, limit) => {
        const rows = await this.records.listByPet(pet.clinicId, pet.id, limit);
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
      this.provider,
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
      today: zonedDateIso(this.clock.now(), timeZone),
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
            label: `${RECORD_LABEL[record.kind] ?? 'Record'}, ${CITATION_DATE(timeZone).format(new Date(record.occurredAt))}`,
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

  private reserveQuota(ownerId: string): string {
    const today = utcDateIso(this.clock.now());
    for (const key of this.usage.keys()) if (!key.endsWith(today)) this.usage.delete(key);
    const key = `${ownerId}:${today}`;
    const used = this.usage.get(key) ?? 0;
    if (used >= this.dailyLimit)
      throw new RateLimitError(`You have reached today's limit of ${this.dailyLimit} questions`);
    this.usage.set(key, used + 1);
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
