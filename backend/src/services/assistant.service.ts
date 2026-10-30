import { AssistantAgent, type ConversationTurn } from '../common/ai/agents/assistant.agent.js'
import type { ModelProvider } from '../common/ai/provider.js'
import { retrieve, type RetrievalSources } from '../common/ai/retrieval.js'
import { ForbiddenError, NotFoundError, RateLimitError } from '../common/errors.js'
import type { Clock } from '../common/time.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { KnowledgeRepo } from '../domain/repositories/knowledge.repository.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { RecordsRepo } from '../domain/repositories/records.repository.js'

export type Actor = { sub: string; role: 'owner' | 'vet' | 'admin'; clinicId?: string }

export type Citation = { recordId?: string; articleId?: string; label: string }
export type AssistantReply = {
  answer: string
  citations: Citation[]
  suggestedAppointment?: { urgency: 'routine' | 'soon' | 'urgent'; durationMinutes: number }
}

export class AssistantService {
  private readonly agent: AssistantAgent
  private readonly usage = new Map<string, number>()

  constructor(
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly records: RecordsRepo,
    private readonly knowledge: KnowledgeRepo,
    private readonly clinics: ClinicsRepo,
    provider: ModelProvider,
    private readonly clock: Clock,
    private readonly dailyLimit: number,
  ) {
    this.agent = new AssistantAgent(provider)
    this.provider = provider
  }

  private readonly provider: ModelProvider

  async ask(
    actor: Actor,
    petId: string,
    question: string,
    history: ConversationTurn[] = [],
  ): Promise<AssistantReply> {
    if (actor.role !== 'owner' || !actor.clinicId) throw new ForbiddenError('Owner account required')
    const owner = await this.owners.findByUserId(actor.clinicId, actor.sub)
    if (!owner) throw new ForbiddenError('Owner profile not found')
    const pet = await this.pets.findById(owner.clinicId, petId)
    if (!pet) throw new NotFoundError('Pet not found')
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner')
    const quotaKey = this.checkQuota(owner.id)

    const clinic = await this.clinics.findById(owner.clinicId)
    const sources: RetrievalSources = {
      searchKnowledge: (_scope, embedding, limit) =>
        this.knowledge.searchChunks(pet.clinicId, pet.species, embedding, limit),
      recentRecords: async (_scope, limit) => {
        const rows = await this.records.listByPet(pet.clinicId, pet.id, limit)
        return rows.map((row) => ({
          id: row.id,
          kind: row.kind,
          occurredAt: row.occurredAt.toISOString(),
          data: row.data,
          summary: row.summary,
        }))
      },
    }
    const context = await retrieve(this.provider, sources, {
      ownerId: owner.id,
      petId: pet.id,
      question,
      limit: 5,
    })
    const result = await this.agent.run({
      question,
      history,
      petName: pet.name,
      species: pet.species,
      clinicName: clinic?.name ?? 'your clinic',
      today: this.clock.now().toISOString().slice(0, 10),
      chunks: context.chunks,
      records: context.records,
    })
    this.usage.set(quotaKey, (this.usage.get(quotaKey) ?? 0) + 1)

    const citations: Citation[] = []
    for (const citation of result.citations) {
      if (citation.articleId) {
        const hit = context.chunks.find((chunk) => chunk.articleId === citation.articleId)
        if (hit && !citations.some((existing) => existing.articleId === citation.articleId))
          citations.push({ articleId: citation.articleId, label: hit.title })
      } else if (citation.recordId) {
        const record = context.records.find((row) => row.id === citation.recordId)
        if (record && !citations.some((existing) => existing.recordId === citation.recordId))
          citations.push({
            recordId: citation.recordId,
            label: `${record.kind} record, ${record.occurredAt.slice(0, 10)}`,
          })
      }
    }
    const reply: AssistantReply = { answer: result.answer, citations }
    if (result.suggestBooking)
      reply.suggestedAppointment = { urgency: result.urgency ?? 'routine', durationMinutes: 30 }
    return reply
  }

  private checkQuota(ownerId: string): string {
    const today = this.clock.now().toISOString().slice(0, 10)
    for (const key of this.usage.keys()) if (!key.endsWith(today)) this.usage.delete(key)
    const key = `${ownerId}:${today}`
    if ((this.usage.get(key) ?? 0) >= this.dailyLimit)
      throw new RateLimitError(`You have reached today's limit of ${this.dailyLimit} questions`)
    return key
  }
}
