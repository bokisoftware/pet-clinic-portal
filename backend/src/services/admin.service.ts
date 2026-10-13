import { AnalyticsAgent, type AnalyticsAnswer } from '../common/ai/agents/analytics.agent.js'
import type { AnalyticsSource, RangeFilter } from '../common/ai/agents/tools/analytics.tools.js'
import { embedArticle } from '../common/ai/embeddings.js'
import type { ModelProvider } from '../common/ai/provider.js'
import { NotFoundError, ValidationError } from '../common/errors.js'
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { KnowledgeRepo } from '../domain/repositories/knowledge.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { Clinic } from '../domain/schema/clinics.js'
import type { KnowledgeArticle } from '../domain/schema/knowledge.js'

export type ArticleInput = {
  clinicId?: string | null
  title: string
  body: string
  species?: string[] | null
  published?: boolean
}
export type ArticleWithChunks = { article: KnowledgeArticle; chunkCount: number }

// Admin-only operations across clinics (section 7, admin): clinics overview, knowledge base, analytics (step 21).
export class AdminService {
  private readonly analytics: AnalyticsAgent

  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly pets: PetsRepo,
    private readonly knowledge: KnowledgeRepo,
    private readonly provider: ModelProvider,
  ) {
    this.analytics = new AnalyticsAgent(provider, this.analyticsSource())
  }

  /** Every clinic, active or not, for the admin console. */
  async listClinics(): Promise<Clinic[]> {
    return this.clinics.listAll()
  }

  /** Natural-language question over clinic data; read-only tools, at most 5 tool calls (section 7). */
  async ask(question: string, clinicId?: string): Promise<AnalyticsAnswer> {
    const trimmed = question.trim()
    if (!trimmed) throw new ValidationError('Question is empty', [{ path: 'question', message: 'Required' }])
    if (clinicId) await this.assertClinic(clinicId)
    return this.analytics.run(clinicId ? { question: trimmed, clinicId } : { question: trimmed })
  }

  /** The tools read through repositories, never raw SQL from the model. */
  private analyticsSource(): AnalyticsSource {
    const appointments = this.appointments
    const pets = this.pets
    return {
      countAppointments: (f) => appointments.countForAdmin(f),
      noShowRate: async (f: RangeFilter) => {
        const t = await appointments.noShowTotalsForAdmin(f)
        const total = t.completed + t.noShow
        return { ...t, rate: total === 0 ? 0 : Math.round((t.noShow / total) * 1000) / 1000 }
      },
      appointmentsByVet: (clinicId, range) => appointments.countByVetForAdmin(clinicId, range.from, range.to),
      patientsByClinic: (range) => pets.countByClinicForAdmin(range.from, range.to),
      revenueProxy: async (f: RangeFilter) => {
        const t = await appointments.completedMinutesForAdmin(f)
        return {
          completedAppointments: t.count,
          totalMinutes: t.minutes,
          proxy: t.count * (t.count === 0 ? 0 : Math.round(t.minutes / t.count)),
        }
      },
    }
  }

  /** Every knowledge article with its chunk count. */
  async listArticles(): Promise<ArticleWithChunks[]> {
    const articles = await this.knowledge.listAll()
    const out: ArticleWithChunks[] = []
    for (const article of articles)
      out.push({ article, chunkCount: await this.knowledge.countChunks(article.id) })
    return out
  }

  /** Creates an article (clinic-specific or global), chunks and embeds it with the configured provider (section 10). */
  async createArticle(input: ArticleInput): Promise<ArticleWithChunks> {
    await this.assertClinic(input.clinicId)
    const article = await this.knowledge.create({
      clinicId: input.clinicId ?? null,
      title: input.title.trim(),
      body: input.body.trim(),
      species: input.species ?? null,
      published: input.published ?? false,
    })
    const chunkCount = await this.reembed(article)
    return { article, chunkCount }
  }

  /** Updates an article and re-embeds its chunks when the body changed (section 10). */
  async updateArticle(id: string, patch: Partial<ArticleInput>): Promise<ArticleWithChunks> {
    const existing = await this.knowledge.findById(id)
    if (!existing) throw new NotFoundError('Article not found')
    if (patch.clinicId !== undefined) await this.assertClinic(patch.clinicId)
    const changes: Partial<KnowledgeArticle> = {}
    if (patch.title !== undefined) changes.title = patch.title.trim()
    if (patch.body !== undefined) changes.body = patch.body.trim()
    if (patch.species !== undefined) changes.species = patch.species
    if (patch.published !== undefined) changes.published = patch.published
    if (patch.clinicId !== undefined) changes.clinicId = patch.clinicId
    const article = await this.knowledge.update(id, changes)
    if (!article) throw new NotFoundError('Article not found')
    const chunkCount =
      patch.body !== undefined && patch.body.trim() !== existing.body
        ? await this.reembed(article)
        : await this.knowledge.countChunks(id)
    return { article, chunkCount }
  }

  private async reembed(article: KnowledgeArticle): Promise<number> {
    const chunks = await embedArticle(this.provider, article.body)
    return this.knowledge.replaceChunks(article.id, chunks)
  }

  private async assertClinic(clinicId: string | null | undefined): Promise<void> {
    if (!clinicId) return
    const clinic = await this.clinics.findById(clinicId)
    if (!clinic)
      throw new ValidationError('Unknown clinic', [{ path: 'clinicId', message: 'No clinic with this id' }])
  }
}
