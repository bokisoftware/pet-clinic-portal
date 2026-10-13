import { AssistantAgent } from '../common/ai/agents/assistant.agent.js'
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

// Section 7, assistant: scope is always { ownerId, petId }; retrieval never sees another owner's data.
export class AssistantService {
  private readonly agent: AssistantAgent
  /** Questions asked per owner per UTC day; moves to a table when a single instance is no longer enough. */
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

  /**
   * Answers an owner's question about their own pet from the pet's records and the clinic's (plus global)
   * knowledge; 20 questions per owner per day; citations are limited to what was retrieved.
   */
  async ask(actor: Actor, petId: string, question: string): Promise<AssistantReply> {
    if (actor.role !== 'owner' || !actor.clinicId) throw new ForbiddenError('Owner account required')
    const owner = await this.owners.findByUserId(actor.clinicId, actor.sub)
    if (!owner) throw new ForbiddenError('Owner profile not found')
    const pet = await this.pets.findById(owner.clinicId, petId)
    if (!pet) throw new NotFoundError('Pet not found')
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner')
    this.consume(owner.id)

    const clinic = await this.clinics.findById(owner.clinicId)
    const sources: RetrievalSources = {
      searchKnowledge: (scope, embedding, limit) =>
        this.knowledge
          .searchChunks(pet.clinicId, pet.species, embedding, limit)
          .then((hits) => (scope.petId === pet.id ? hits : [])),
      recentRecords: async (scope, limit) => {
        if (scope.ownerId !== owner.id) return []
        const rows = await this.records.listByPet(pet.clinicId, pet.id, limit)
        return rows.map((r) => ({
          id: r.id,
          kind: r.kind,
          occurredAt: r.occurredAt.toISOString(),
          data: r.data,
          summary: r.summary,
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
      petName: pet.name,
      species: pet.species,
      clinicName: clinic?.name ?? 'your clinic',
      chunks: context.chunks,
      records: context.records,
    })

    const citations: Citation[] = []
    for (const c of result.citations) {
      if (c.articleId) {
        const hit = context.chunks.find((h) => h.articleId === c.articleId)
        if (hit && !citations.some((x) => x.articleId === c.articleId))
          citations.push({ articleId: c.articleId, label: hit.title })
      } else if (c.recordId) {
        const rec = context.records.find((r) => r.id === c.recordId)
        if (rec && !citations.some((x) => x.recordId === c.recordId))
          citations.push({
            recordId: c.recordId,
            label: `${rec.kind} record, ${rec.occurredAt.slice(0, 10)}`,
          })
      }
    }
    const reply: AssistantReply = { answer: result.answer, citations }
    if (result.suggestBooking)
      reply.suggestedAppointment = { urgency: result.urgency ?? 'routine', durationMinutes: 30 }
    return reply
  }

  /** Counts a question against today's quota and throws RateLimitError once it is exceeded. */
  private consume(ownerId: string): void {
    const key = `${ownerId}:${this.clock.now().toISOString().slice(0, 10)}`
    const used = this.usage.get(key) ?? 0
    if (used >= this.dailyLimit)
      throw new RateLimitError(`You have reached today's limit of ${this.dailyLimit} questions`)
    this.usage.set(key, used + 1)
  }
}
