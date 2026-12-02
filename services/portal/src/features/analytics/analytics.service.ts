import { adminScope, isDemoAdmin, type Actor } from '../../common/auth/actor.js';
import { DashboardInsightsAgent } from './agents/dashboard-insights.agent.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import type { InvoiceSource, RevenueFacts } from '../../common/clients/billing-client.js';
import { ValidationError, errorMessage } from '../../common/http/errors.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import { type Clock, utcDateIso } from '../../common/time.js';
import type { AnalyticsRepo } from './analytics.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { AnalyticsRange, Dashboard, Insights, PeriodDays } from './analytics.types.js';
import { rangeDays, rangeLabel } from './analytics-range.js';
import {
  RULE_FINDINGS,
  TOP_REASONS,
  buildKpis,
  busiestTimes,
  combineRevenue,
  newPatientBuckets,
  noShowTrend,
  reasonMix,
  speciesMix,
  weeklyOutcomes,
} from './dashboard-figures.js';
import { figureFacts, ruleFindings, ruleFollowUps, topUp } from './insight-facts.js';

export type AnalyticsDeps = {
  analytics: AnalyticsRepo;
  clinics: ClinicsRepo;
  invoices: InvoiceSource;
  provider: ModelProvider;
  clock: Clock;
  log?: WarnLogger;
};

function spanKey(range: AnalyticsRange): string {
  return range.period === 'custom' ? `${range.from ?? ''}..${range.to ?? ''}` : range.period;
}

export class AnalyticsService {
  private readonly log: WarnLogger;
  private readonly agent: DashboardInsightsAgent;
  private readonly cache = new Map<string, Promise<Insights>>();

  constructor(private readonly deps: AnalyticsDeps) {
    this.log = deps.log ?? silentLogger;
    this.agent = new DashboardInsightsAgent(deps.provider);
  }

  async dashboard(actor: Actor, clinicId: string | undefined, range: AnalyticsRange): Promise<Dashboard> {
    return this.buildDashboard(adminScope(actor, clinicId), range, !isDemoAdmin(actor));
  }

  private async buildDashboard(
    clinicId: string | undefined,
    range: AnalyticsRange,
    platformFigures: boolean,
  ): Promise<Dashboard> {
    const clinic = clinicId ? await this.requireClinic(clinicId) : null;
    const now = this.deps.clock.now();
    const days = rangeDays(utcDateIso(now), range);
    const at = (day: string) => new Date(`${day}T00:00:00Z`);
    const [rows, revenue] = await Promise.all([
      this.deps.analytics.dashboardForAdmin(
        {
          clinicId: clinic?.id ?? null,
          previousFrom: at(days.previousFrom),
          from: at(days.from),
          to: at(days.end),
        },
        TOP_REASONS,
      ),
      this.revenue(clinic?.id ?? null, days),
    ]);
    const weeks = weeklyOutcomes(rows.appointmentsByDay, days);
    return {
      clinicId: clinic?.id ?? null,
      clinicName: clinic?.name ?? null,
      period: range.period,
      from: days.from,
      to: days.to,
      previousFrom: days.previousFrom,
      previousTo: days.previousTo,
      generatedAt: now,
      kpis: buildKpis(rows, days, revenue, clinic !== null).filter(
        (item) => platformFigures || item.id !== 'ai_requests',
      ),
      appointmentsByWeek: weeks,
      noShowTrend: noShowTrend(weeks),
      newPatients: newPatientBuckets(rows.firstVisitsByDay, days),
      visitReasons: reasonMix(rows.reasons, rows.reasonTotal),
      speciesMix: speciesMix(rows.species),
      busiestTimes: busiestTimes(rows.slots),
    };
  }

  async insights(
    actor: Actor,
    requestedClinicId: string | undefined,
    range: AnalyticsRange,
    refresh = false,
  ): Promise<Insights> {
    const clinicId = adminScope(actor, requestedClinicId);
    const clinic = clinicId ? await this.requireClinic(clinicId) : null;
    const day = utcDateIso(this.deps.clock.now());
    const platformFigures = !isDemoAdmin(actor);
    const span = spanKey(range);
    const key = `${platformFigures ? 'platform' : 'clinic'}:${clinic?.id ?? 'all'}:${span}:${day}`;
    const cached = this.cache.get(key);
    if (cached && !refresh) return cached;
    for (const old of this.cache.keys()) if (!old.endsWith(`:${day}`)) this.cache.delete(old);
    const pending = this.analyse(clinic?.id, clinic?.name ?? null, range, platformFigures).then(
      ({ insights, keep }) => {
        if (!keep) this.cache.delete(key);
        return insights;
      },
      (error: unknown) => {
        this.cache.delete(key);
        throw error;
      },
    );
    this.cache.set(key, pending);
    return pending;
  }

  private async analyse(
    clinicId: string | undefined,
    clinicName: string | null,
    range: AnalyticsRange,
    platformFigures: boolean,
  ): Promise<{ insights: Insights; keep: boolean }> {
    const dashboard = await this.buildDashboard(clinicId, range, platformFigures);
    const periodLabel = rangeLabel(dashboard.period, dashboard.from, dashboard.to);
    const figures = figureFacts(dashboard);
    const rules = ruleFindings(dashboard, figures);
    const base = { clinicId: dashboard.clinicId, period: range.period, generatedAt: this.deps.clock.now() };
    if (figures.length === 0)
      return {
        insights: { ...base, writtenBy: 'rules', findings: [], followUps: ruleFollowUps(periodLabel) },
        keep: true,
      };
    try {
      const draft = await this.agent.analyse({
        scope: clinicName ?? 'all clinics',
        periodLabel,
        figures,
      });
      return {
        insights: {
          ...base,
          writtenBy: 'model',
          findings: topUp(draft.findings, rules),
          followUps: draft.followUps.length ? draft.followUps : ruleFollowUps(periodLabel),
        },
        keep: !draft.fallback,
      };
    } catch (error) {
      this.log.warn(
        { err: errorMessage(error), clinicId: dashboard.clinicId },
        'dashboard analysis fell back to rules',
      );
      return {
        insights: {
          ...base,
          writtenBy: 'rules',
          findings: rules.slice(0, RULE_FINDINGS),
          followUps: ruleFollowUps(periodLabel),
        },
        keep: false,
      };
    }
  }

  private async revenue(
    clinicId: string | null,
    days: PeriodDays,
  ): Promise<{ current: RevenueFacts; previous: RevenueFacts } | null> {
    const ids = clinicId
      ? [clinicId]
      : (await this.deps.clinics.listAll())
          .filter((clinic) => !clinic.demoSandbox)
          .map((clinic) => clinic.id);
    const [current, previous] = await Promise.all([
      Promise.all(ids.map((id) => this.deps.invoices.summary(id, days.from, days.to))).then(combineRevenue),
      Promise.all(ids.map((id) => this.deps.invoices.summary(id, days.previousFrom, days.previousTo))).then(
        combineRevenue,
      ),
    ]);
    return current && previous ? { current, previous } : null;
  }

  private async requireClinic(clinicId: string) {
    const clinic = await this.deps.clinics.findById(clinicId);
    if (!clinic)
      throw new ValidationError('Unknown clinic', [{ path: 'clinicId', message: 'No clinic with this id' }]);
    return clinic;
  }
}
