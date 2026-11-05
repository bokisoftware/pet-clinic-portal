import { AnalyticsAgent, type AnalyticsAnswer } from '../common/ai/agents/analytics.agent.js';
import { ArticleDraftAgent } from '../common/ai/agents/article-draft.agent.js';
import type { AnalyticsSource, RangeFilter } from '../common/ai/agents/tools/analytics.tools.js';
import { embedArticle, type EmbeddedChunk } from '../common/ai/embeddings.js';
import type { ModelProvider } from '../common/ai/provider.js';
import { errorMessage, NotFoundError, ValidationError } from '../common/errors.js';
import { silentLogger, type WarnLogger } from '../common/logger.js';
import { utcDateIso, type Clock } from '../common/time.js';
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js';
import type { ClinicListRow, ClinicsRepo } from '../domain/repositories/clinics.repository.js';
import type { KnowledgeRepo } from '../domain/repositories/knowledge.repository.js';
import type { PetsRepo } from '../domain/repositories/pets.repository.js';
import type { Clinic } from '../domain/schema/clinics.js';
import type { KnowledgeArticle } from '../domain/schema/knowledge.js';

export type ArticleInput = {
  clinicId?: string | null;
  title: string;
  body: string;
  species?: string[] | null;
  published?: boolean;
};
export type ArticleWithChunks = { article: KnowledgeArticle; chunkCount: number };

export class AdminService {
  private readonly analytics: AnalyticsAgent;
  private readonly articleDraft: ArticleDraftAgent;

  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly pets: PetsRepo,
    private readonly knowledge: KnowledgeRepo,
    private readonly provider: ModelProvider,
    private readonly clock: Clock,
    private readonly log: WarnLogger = silentLogger,
  ) {
    this.analytics = new AnalyticsAgent(provider, this.analyticsSource());
    this.articleDraft = new ArticleDraftAgent(provider);
  }

  async listClinics(): Promise<ClinicListRow[]> {
    return this.clinics.listAll();
  }

  async ask(question: string, clinicId?: string): Promise<AnalyticsAnswer> {
    const trimmed = question.trim();
    if (!trimmed) throw new ValidationError('Question is empty', [{ path: 'question', message: 'Required' }]);
    const today = utcDateIso(this.clock.now());
    const clinic = clinicId ? await this.requireClinic(clinicId) : null;
    return this.analytics.run(
      clinic
        ? { question: trimmed, today, clinic: { id: clinic.id, name: clinic.name } }
        : { question: trimmed, today },
    );
  }

  private analyticsSource(): AnalyticsSource {
    const appointments = this.appointments;
    const pets = this.pets;
    return {
      countAppointments: (f) => appointments.countForAdmin(f),
      noShowRate: async (f: RangeFilter) => {
        const t = await appointments.noShowTotalsForAdmin(f);
        const total = t.completed + t.noShow;
        return { ...t, rate: total === 0 ? 0 : Math.round((t.noShow / total) * 1000) / 1000 };
      },
      appointmentsByVet: (clinicId, range) => appointments.countByVetForAdmin(clinicId, range.from, range.to),
      patientsByClinic: (range) => pets.countByClinicForAdmin(range.from, range.to),
      revenueProxy: async (f: RangeFilter) => {
        const t = await appointments.completedMinutesForAdmin(f);
        return {
          completedAppointments: t.count,
          totalMinutes: t.minutes,
        };
      },
    };
  }

  async listArticles(): Promise<ArticleWithChunks[]> {
    const [articles, counts] = await Promise.all([
      this.knowledge.listAll(),
      this.knowledge.countChunksByArticle(),
    ]);
    return articles.map((article) => ({ article, chunkCount: counts.get(article.id) ?? 0 }));
  }

  async createArticle(input: ArticleInput): Promise<ArticleWithChunks> {
    await this.assertClinic(input.clinicId);
    const body = input.body.trim();
    const chunks = await this.embedOrNothing(body);
    const article = await this.knowledge.create({
      clinicId: input.clinicId ?? null,
      title: input.title.trim(),
      body,
      species: input.species ?? null,
      published: input.published ?? false,
    });
    const chunkCount = await this.knowledge.replaceChunks(article.id, chunks);
    return { article, chunkCount };
  }

  async updateArticle(id: string, patch: Partial<ArticleInput>): Promise<ArticleWithChunks> {
    const existing = await this.knowledge.findById(id);
    if (!existing) throw new NotFoundError('Article not found');
    const newBody = patch.body?.trim();
    const chunks =
      newBody !== undefined && newBody !== existing.body ? await this.embedOrNothing(newBody) : null;
    if (patch.clinicId !== undefined) await this.assertClinic(patch.clinicId);
    const changes: Partial<KnowledgeArticle> = {};
    if (patch.title !== undefined) changes.title = patch.title.trim();
    if (patch.body !== undefined) changes.body = patch.body.trim();
    if (patch.species !== undefined) changes.species = patch.species;
    if (patch.published !== undefined) changes.published = patch.published;
    if (patch.clinicId !== undefined) changes.clinicId = patch.clinicId;
    const article = await this.knowledge.update(id, changes);
    if (!article) throw new NotFoundError('Article not found');
    const chunkCount = chunks
      ? await this.knowledge.replaceChunks(article.id, chunks)
      : await this.knowledge.countChunks(id);
    return { article, chunkCount };
  }

  async draftArticle(title: string, species: string[]): Promise<string> {
    const trimmed = title.trim();
    if (!trimmed) throw new ValidationError('Title is empty', [{ path: 'title', message: 'Required' }]);
    return this.articleDraft.run({ title: trimmed, species });
  }

  private async embedOrNothing(body: string): Promise<EmbeddedChunk[]> {
    return embedArticle(this.provider, body).catch((error: unknown) => {
      this.log.warn({ err: errorMessage(error) }, 'article saved without embeddings');
      return [];
    });
  }

  async reindexKnowledge(): Promise<{ articles: number; chunks: number }> {
    let chunkTotal = 0;
    const articles = await this.knowledge.listAll();
    for (const article of articles) {
      const chunks = await embedArticle(this.provider, article.body);
      chunkTotal += await this.knowledge.replaceChunks(article.id, chunks);
    }
    return { articles: articles.length, chunks: chunkTotal };
  }

  private async assertClinic(clinicId: string | null | undefined): Promise<void> {
    if (clinicId) await this.requireClinic(clinicId);
  }

  private async requireClinic(clinicId: string): Promise<Clinic> {
    const clinic = await this.clinics.findById(clinicId);
    if (!clinic)
      throw new ValidationError('Unknown clinic', [{ path: 'clinicId', message: 'No clinic with this id' }]);
    return clinic;
  }
}
