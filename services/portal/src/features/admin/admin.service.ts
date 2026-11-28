import { adminScope, forbidInDemo, isDemoAdmin, type Actor } from '../../common/auth/actor.js';
import { AnalyticsAgent, type AnalyticsAnswer } from './agents/analytics.agent.js';
import { ArticleDraftAgent } from './agents/article-draft.agent.js';
import type { AnalyticsSource, RangeFilter } from './agents/tools/analytics.tools.js';
import { embedArticle, type EmbeddedChunk } from '../../common/ai/embeddings.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import { errorMessage, NotFoundError, ValidationError } from '../../common/http/errors.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import { utcDateIso, type Clock } from '../../common/time.js';
import type { AppointmentsRepo } from '../appointments/appointments.repository.js';
import type { ClinicListRow, ClinicsRepo } from '../clinics/clinics.repository.js';
import type { KnowledgeRepo } from './knowledge.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { Clinic } from '../../db/schema/clinics.js';
import type { KnowledgeArticle } from '../../db/schema/knowledge.js';
import type { CreateArticleBody } from './admin.schema.js';
import type { Static } from '@sinclair/typebox';

export type ArticleInput = Static<typeof CreateArticleBody>;
export type ArticleWithChunks = { article: KnowledgeArticle; chunkCount: number };

export type AdminDeps = {
  clinics: ClinicsRepo;
  appointments: AppointmentsRepo;
  pets: PetsRepo;
  knowledge: KnowledgeRepo;
  provider: ModelProvider;
  clock: Clock;
  log?: WarnLogger;
};

export class AdminService {
  private readonly log: WarnLogger;
  private readonly analytics: AnalyticsAgent;
  private readonly articleDraft: ArticleDraftAgent;

  constructor(private readonly deps: AdminDeps) {
    this.log = deps.log ?? silentLogger;
    this.analytics = new AnalyticsAgent(deps.provider, this.analyticsSource());
    this.articleDraft = new ArticleDraftAgent(deps.provider);
  }

  async listClinics(actor: Actor): Promise<ClinicListRow[]> {
    const all = await this.deps.clinics.listAll();
    return isDemoAdmin(actor) ? all.filter((clinic) => clinic.id === actor.clinicId) : all;
  }

  async ask(actor: Actor, question: string, requestedClinicId?: string): Promise<AnalyticsAnswer> {
    const clinicId = adminScope(actor, requestedClinicId);
    const trimmed = question.trim();
    if (!trimmed) throw new ValidationError('Question is empty', [{ path: 'question', message: 'Required' }]);
    const today = utcDateIso(this.deps.clock.now());
    const clinic = clinicId ? await this.requireClinic(clinicId) : null;
    return this.analytics.run(
      clinic
        ? { question: trimmed, today, clinic: { id: clinic.id, name: clinic.name } }
        : { question: trimmed, today },
    );
  }

  private analyticsSource(): AnalyticsSource {
    const appointments = this.deps.appointments;
    const pets = this.deps.pets;
    return {
      countAppointments: (filter) => appointments.countForAdmin(filter),
      noShowRate: async (filter: RangeFilter) => {
        const totals = await appointments.noShowTotalsForAdmin(filter);
        const total = totals.completed + totals.noShow;
        return { ...totals, rate: total === 0 ? 0 : Math.round((totals.noShow / total) * 1000) / 1000 };
      },
      appointmentsByVet: (clinicId, range) => appointments.countByVetForAdmin(clinicId, range.from, range.to),
      patientsByClinic: (range) => pets.countByClinicForAdmin(range.from, range.to),
      revenueProxy: async (filter: RangeFilter) => {
        const totals = await appointments.completedMinutesForAdmin(filter);
        return {
          completedAppointments: totals.count,
          totalMinutes: totals.minutes,
        };
      },
    };
  }

  async careArticles(actor: Actor): Promise<CareArticleRow[]> {
    const articles = await this.deps.knowledge.listAll();
    return articles.filter((article) => readableBy(actor, article)).map(toCareArticle);
  }

  async careArticle(actor: Actor, id: string): Promise<CareArticleRow> {
    const article = await this.deps.knowledge.findById(id);
    if (!article || !readableBy(actor, article))
      throw new NotFoundError('This article is no longer available');
    return toCareArticle(article);
  }

  async listArticles(actor: Actor): Promise<ArticleWithChunks[]> {
    const [all, counts] = await Promise.all([
      this.deps.knowledge.listAll(),
      this.deps.knowledge.countChunksByArticle(),
    ]);
    const articles = isDemoAdmin(actor)
      ? all.filter((article) =>
          article.clinicId === null ? article.published : article.clinicId === actor.clinicId,
        )
      : all;
    return articles.map((article) => ({ article, chunkCount: counts.get(article.id) ?? 0 }));
  }

  async createArticle(actor: Actor, input: ArticleInput): Promise<ArticleWithChunks> {
    forbidInDemo(actor);
    await this.assertClinic(input.clinicId);
    const body = input.body.trim();
    const chunks = await this.embedOrNothing(body);
    const article = await this.deps.knowledge.create({
      clinicId: input.clinicId ?? null,
      title: input.title.trim(),
      body,
      species: input.species ?? null,
      published: input.published ?? false,
    });
    const chunkCount = await this.deps.knowledge.replaceChunks(article.id, chunks);
    return { article, chunkCount };
  }

  async deleteArticle(actor: Actor, id: string): Promise<void> {
    forbidInDemo(actor);
    if (!(await this.deps.knowledge.findById(id))) throw new NotFoundError('Article not found');
    await this.deps.knowledge.remove(id);
  }

  async updateArticle(actor: Actor, id: string, patch: Partial<ArticleInput>): Promise<ArticleWithChunks> {
    forbidInDemo(actor);
    const existing = await this.deps.knowledge.findById(id);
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
    const article = await this.deps.knowledge.update(id, changes);
    if (!article) throw new NotFoundError('Article not found');
    const chunkCount = chunks
      ? await this.deps.knowledge.replaceChunks(article.id, chunks)
      : await this.deps.knowledge.countChunks(id);
    return { article, chunkCount };
  }

  async draftArticle(title: string, species: string[]): Promise<string> {
    const trimmed = title.trim();
    if (!trimmed) throw new ValidationError('Title is empty', [{ path: 'title', message: 'Required' }]);
    return this.articleDraft.run({ title: trimmed, species });
  }

  private async embedOrNothing(body: string): Promise<EmbeddedChunk[]> {
    return embedArticle(this.deps.provider, body).catch((error: unknown) => {
      this.log.warn({ err: errorMessage(error) }, 'article saved without embeddings');
      return [];
    });
  }

  async reindexKnowledge(): Promise<{ articles: number; chunks: number }> {
    let chunkTotal = 0;
    const articles = await this.deps.knowledge.listAll();
    for (const article of articles) {
      const chunks = await embedArticle(this.deps.provider, article.body);
      chunkTotal += await this.deps.knowledge.replaceChunks(article.id, chunks);
    }
    return { articles: articles.length, chunks: chunkTotal };
  }

  private async assertClinic(clinicId: string | null | undefined): Promise<void> {
    if (clinicId) await this.requireClinic(clinicId);
  }

  private async requireClinic(clinicId: string): Promise<Clinic> {
    const clinic = await this.deps.clinics.findById(clinicId);
    if (!clinic)
      throw new ValidationError('Unknown clinic', [{ path: 'clinicId', message: 'No clinic with this id' }]);
    return clinic;
  }
}

export type CareArticleRow = {
  id: string;
  title: string;
  species: string[];
  excerpt: string;
  body: string;
  updatedAt: Date;
};

const EXCERPT_CHARS = 160;

function readableBy(actor: Actor, article: KnowledgeArticle): boolean {
  return article.published && (article.clinicId === null || article.clinicId === actor.clinicId);
}

function toCareArticle(article: KnowledgeArticle): CareArticleRow {
  const firstLine = article.body.split('\n').find((line) => line.trim().length > 0) ?? '';
  const plain = firstLine.replace(/^[-*#\s]+/, '').trim();
  return {
    id: article.id,
    title: article.title,
    species: article.species ?? [],
    excerpt: plain.length > EXCERPT_CHARS ? `${plain.slice(0, EXCERPT_CHARS).trimEnd()}…` : plain,
    body: article.body,
    updatedAt: article.updatedAt,
  };
}
