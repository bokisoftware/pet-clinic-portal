import { assertClinicScope, type Actor } from '../../common/auth/actor.js';
import {
  BriefingAgent,
  type BriefingFact,
  type BriefingItem,
  type BriefingTone,
} from './agents/briefing.agent.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import { formatAmount, type InvoiceSource, type RevenueFacts } from '../../common/clients/billing-client.js';
import { errorMessage, ForbiddenError, NotFoundError } from '../../common/http/errors.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import type {
  ClinicInsightsSource,
  RetentionFacts,
  WeeklyFinding,
} from '../../common/clients/insights-client.js';
import { addDaysIso, DAY_MS, utcDateIso, type Clock } from '../../common/time.js';
import type { AppointmentsRepo } from '../appointments/appointments.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { BriefingResponse } from './briefing.schema.js';
import type { Static } from '@sinclair/typebox';

export type Briefing = Static<typeof BriefingResponse>;

const PERIOD_DAYS = 30;
const NO_SHOW_DAYS = 90;
const REVENUE_DROP_WATCH = -0.05;
const REVENUE_DROP_BAD = -0.15;
const OUTSTANDING_WATCH_SHARE = 0.3;
const DRAFTS_BAD = 5;
const NO_SHOW_WATCH = 0.08;
const NO_SHOW_BAD = 0.12;
const LAPSED_WATCH = 0.12;
const LAPSED_BAD = 0.25;
const RULE_BRIEFING_ITEMS = 5;

type NoShowTotals = { completed: number; noShow: number };
const METRIC_LABEL: Record<WeeklyFinding['metric'], string> = {
  bookings: 'Bookings made last week',
  visits: 'Visits last week',
  no_shows: 'No-shows last week',
  cancellations: 'Cancellations last week',
};

function percent(value: number): string {
  return `${Math.round(value * 1000) / 10}%`;
}

function signedPercent(value: number): string {
  return value >= 0 ? `+${percent(value)}` : percent(value);
}

function grade(value: number, watchAbove: number, badAbove: number): BriefingTone {
  if (value > badAbove) return 'bad';
  if (value > watchAbove) return 'watch';
  return 'good';
}

function change(current: number, previous: number): number | null {
  return previous === 0 ? null : (current - previous) / previous;
}

export type BriefingDeps = {
  clinics: ClinicsRepo;
  appointments: AppointmentsRepo;
  invoices: InvoiceSource;
  insights: ClinicInsightsSource;
  provider: ModelProvider;
  clock: Clock;
  log?: WarnLogger;
};

export class BriefingService {
  private readonly log: WarnLogger;
  private readonly agent: BriefingAgent;
  private readonly cache = new Map<string, Promise<Briefing>>();

  constructor(private readonly deps: BriefingDeps) {
    this.log = deps.log ?? silentLogger;
    this.agent = new BriefingAgent(deps.provider);
  }

  async forClinic(actor: Actor, clinicId: string, refresh = false): Promise<Briefing> {
    if (actor.role !== 'admin') throw new ForbiddenError('Administrators only');
    assertClinicScope(actor, clinicId);
    const clinic = await this.deps.clinics.findById(clinicId);
    if (!clinic) throw new NotFoundError('Clinic not found');
    const key = `${clinic.id}:${utcDateIso(this.deps.clock.now())}`;
    const cached = this.cache.get(key);
    if (cached && !refresh) return cached;
    const pending = this.build(clinic.id, clinic.name).then(
      ({ briefing, complete }) => {
        if (!complete) this.cache.delete(key);
        return briefing;
      },
      (error: unknown) => {
        this.cache.delete(key);
        throw error;
      },
    );
    this.cache.set(key, pending);
    return pending;
  }

  async facts(clinicId: string): Promise<BriefingFact[]> {
    return (await this.gather(clinicId)).facts;
  }

  private async gather(clinicId: string): Promise<{ facts: BriefingFact[]; complete: boolean }> {
    const now = this.deps.clock.now();
    const today = utcDateIso(now);
    const periodStart = addDaysIso(today, -PERIOD_DAYS + 1);
    const previousEnd = addDaysIso(periodStart, -1);
    const previousStart = addDaysIso(previousEnd, -PERIOD_DAYS + 1);
    const noShowFrom = new Date(now.getTime() - NO_SHOW_DAYS * DAY_MS);
    const noShowPreviousFrom = new Date(noShowFrom.getTime() - NO_SHOW_DAYS * DAY_MS);
    const [current, previous, retention, findings, noShows, noShowsBefore] = await Promise.all([
      this.deps.invoices.summary(clinicId, periodStart, today),
      this.deps.invoices.summary(clinicId, previousStart, previousEnd),
      this.deps.insights.retention(clinicId),
      this.deps.insights.weeklyFindings(clinicId),
      this.deps.appointments.noShowTotalsForAdmin({ clinicId, from: noShowFrom, to: now }),
      this.deps.appointments.noShowTotalsForAdmin({ clinicId, from: noShowPreviousFrom, to: noShowFrom }),
    ]);
    const facts = [
      ...revenueFacts(current, previous),
      ...noShowFacts(noShows, noShowsBefore),
      ...retentionFacts(retention),
      ...(findings ?? []).map(findingFact),
    ];
    return { facts, complete: current !== null && retention !== null && findings !== null };
  }

  private async build(
    clinicId: string,
    clinicName: string,
  ): Promise<{ briefing: Briefing; complete: boolean }> {
    const { facts, complete } = await this.gather(clinicId);
    const base = { clinicId, clinicName, generatedAt: this.deps.clock.now(), facts };
    if (facts.length === 0)
      return {
        briefing: { ...base, headline: 'Not enough data for a briefing yet.', items: [], writtenBy: 'rules' },
        complete,
      };
    try {
      return {
        briefing: { ...base, ...(await this.agent.write(clinicName, facts)), writtenBy: 'model' },
        complete,
      };
    } catch (error) {
      this.log.warn({ err: errorMessage(error), clinicId }, 'briefing fell back to rules');
      return { briefing: { ...base, ...ruleBriefing(facts), writtenBy: 'rules' }, complete: false };
    }
  }
}

function revenueFacts(current: RevenueFacts | null, previous: RevenueFacts | null): BriefingFact[] {
  if (!current?.currency) return [];
  const delta = previous ? change(current.issuedCents, previous.issuedCents) : null;
  return [
    {
      id: 'revenue_30d',
      label: `Invoiced in the last ${PERIOD_DAYS} days`,
      value:
        formatAmount(current.issuedCents, current.currency) +
        (delta === null ? '' : ` (${signedPercent(delta)} on the ${PERIOD_DAYS} days before)`),
      tone: delta === null ? 'watch' : grade(-delta, -REVENUE_DROP_WATCH, -REVENUE_DROP_BAD),
    },
    {
      id: 'outstanding',
      label: `Issued but not yet paid (last ${PERIOD_DAYS} days)`,
      value: formatAmount(current.outstandingCents, current.currency),
      tone: current.outstandingCents > current.issuedCents * OUTSTANDING_WATCH_SHARE ? 'watch' : 'good',
    },
    {
      id: 'drafts',
      label: `Completed visits with an invoice still in draft (last ${PERIOD_DAYS} days)`,
      value: String(current.drafts),
      tone: grade(current.drafts, 0, DRAFTS_BAD),
    },
  ];
}

function noShowFacts(current: NoShowTotals, before: NoShowTotals): BriefingFact[] {
  const finished = current.completed + current.noShow;
  if (finished === 0) return [];
  const rate = current.noShow / finished;
  const finishedBefore = before.completed + before.noShow;
  const previousRate = finishedBefore > 0 ? before.noShow / finishedBefore : null;
  return [
    {
      id: 'no_show_rate',
      label: `No-show rate, last ${NO_SHOW_DAYS} days`,
      value:
        percent(rate) +
        (previousRate === null ? '' : ` (${percent(previousRate)} in the ${NO_SHOW_DAYS} days before)`),
      tone: grade(rate, NO_SHOW_WATCH, NO_SHOW_BAD),
    },
  ];
}

function retentionFacts(retention: RetentionFacts | null): BriefingFact[] {
  if (!retention || retention.activeClients + retention.lapsedClients === 0) return [];
  return [
    {
      id: 'lapsed_clients',
      label: 'Owners last seen one to two years ago with nothing booked',
      value: `${retention.lapsedClients} of ${retention.activeClients + retention.lapsedClients}${
        retention.lapsedRate === null ? '' : ` (${percent(retention.lapsedRate)})`
      }`,
      tone: grade(retention.lapsedRate ?? 0, LAPSED_WATCH, LAPSED_BAD),
    },
  ];
}

function findingFact(finding: WeeklyFinding): BriefingFact {
  const worseWhenUp = finding.metric === 'no_shows' || finding.metric === 'cancellations';
  return {
    id: `week_${finding.metric}`,
    label: METRIC_LABEL[finding.metric],
    value: `${finding.value}, usually about ${Math.round(finding.expected)}`,
    tone: worseWhenUp === (finding.direction === 'up') ? 'bad' : 'good',
  };
}

const TONE_ORDER: Record<BriefingTone, number> = { bad: 0, watch: 1, good: 2 };

export function ruleBriefing(facts: BriefingFact[]): { headline: string; items: BriefingItem[] } {
  const ordered = [...facts].sort((first, second) => TONE_ORDER[first.tone] - TONE_ORDER[second.tone]);
  const items = ordered
    .slice(0, RULE_BRIEFING_ITEMS)
    .map((fact) => ({ text: `${fact.label}: ${fact.value}.`, facts: [fact.id], tone: fact.tone }));
  const top = ordered[0];
  return { headline: top ? `${top.label}: ${top.value}.` : 'Nothing stands out.', items };
}
