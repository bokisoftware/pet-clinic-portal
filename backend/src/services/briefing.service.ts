import type { Actor } from '../common/actor.js'
import {
  BriefingAgent,
  type BriefingFact,
  type BriefingItem,
  type BriefingTone,
} from '../common/ai/agents/briefing.agent.js'
import type { ModelProvider } from '../common/ai/provider.js'
import { formatAmount, type InvoiceSource } from '../common/billing-client.js'
import { ForbiddenError, NotFoundError } from '../common/errors.js'
import type { ClinicInsightsSource, WeeklyFinding } from '../common/insights-client.js'
import { addDaysIso, DAY_MS, type Clock } from '../common/time.js'
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'

export type Briefing = {
  clinicId: string
  clinicName: string
  generatedAt: Date
  headline: string
  items: BriefingItem[]
  facts: BriefingFact[]
  writtenBy: 'model' | 'rules'
}

const PERIOD_DAYS = 30
const NO_SHOW_DAYS = 90
const METRIC_LABEL: Record<WeeklyFinding['metric'], string> = {
  bookings: 'Bookings made last week',
  visits: 'Visits last week',
  no_shows: 'No-shows last week',
  cancellations: 'Cancellations last week',
}

function percent(value: number): string {
  return `${Math.round(value * 1000) / 10}%`
}

function change(current: number, previous: number): number | null {
  return previous === 0 ? null : (current - previous) / previous
}

export class BriefingService {
  private readonly agent: BriefingAgent
  private readonly cache = new Map<string, Promise<Briefing>>()

  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly invoices: InvoiceSource,
    private readonly insights: ClinicInsightsSource,
    provider: ModelProvider,
    private readonly clock: Clock,
  ) {
    this.agent = new BriefingAgent(provider)
  }

  async forClinic(actor: Actor, clinicId: string, refresh = false): Promise<Briefing> {
    if (actor.role !== 'admin') throw new ForbiddenError('Administrators only')
    const clinic = await this.clinics.findById(clinicId)
    if (!clinic) throw new NotFoundError('Clinic not found')
    const key = `${clinic.id}:${this.clock.now().toISOString().slice(0, 10)}`
    const cached = this.cache.get(key)
    if (cached && !refresh) return cached
    const pending = this.build(clinic.id, clinic.name).then(
      ({ briefing, complete }) => {
        if (!complete) this.cache.delete(key)
        return briefing
      },
      (error: unknown) => {
        this.cache.delete(key)
        throw error
      },
    )
    this.cache.set(key, pending)
    return pending
  }

  async facts(clinicId: string): Promise<BriefingFact[]> {
    return (await this.gather(clinicId)).facts
  }

  private async gather(clinicId: string): Promise<{ facts: BriefingFact[]; complete: boolean }> {
    const now = this.clock.now()
    const today = now.toISOString().slice(0, 10)
    const periodStart = addDaysIso(today, -PERIOD_DAYS + 1)
    const previousEnd = addDaysIso(periodStart, -1)
    const previousStart = addDaysIso(previousEnd, -PERIOD_DAYS + 1)
    const noShowFrom = new Date(now.getTime() - NO_SHOW_DAYS * DAY_MS)
    const noShowPreviousFrom = new Date(noShowFrom.getTime() - NO_SHOW_DAYS * DAY_MS)
    const [current, previous, retention, findings, noShows, noShowsBefore] = await Promise.all([
      this.invoices.summary(clinicId, periodStart, today),
      this.invoices.summary(clinicId, previousStart, previousEnd),
      this.insights.retention(clinicId),
      this.insights.weeklyFindings(clinicId),
      this.appointments.noShowTotalsForAdmin({ clinicId, from: noShowFrom, to: now }),
      this.appointments.noShowTotalsForAdmin({ clinicId, from: noShowPreviousFrom, to: noShowFrom }),
    ])
    const facts: BriefingFact[] = []
    if (current?.currency) {
      const delta = previous ? change(current.issuedCents, previous.issuedCents) : null
      facts.push({
        id: 'revenue_30d',
        label: `Invoiced in the last ${PERIOD_DAYS} days`,
        value:
          formatAmount(current.issuedCents, current.currency) +
          (delta === null
            ? ''
            : ` (${delta >= 0 ? '+' : ''}${percent(delta)} on the ${PERIOD_DAYS} days before)`),
        tone: delta === null ? 'watch' : delta >= -0.05 ? 'good' : delta < -0.15 ? 'bad' : 'watch',
      })
      facts.push({
        id: 'outstanding',
        label: 'Issued but not yet paid (last 30 days)',
        value: formatAmount(current.outstandingCents, current.currency),
        tone: current.outstandingCents > current.issuedCents * 0.3 ? 'watch' : 'good',
      })
      facts.push({
        id: 'drafts',
        label: 'Completed visits with an invoice still in draft (last 30 days)',
        value: String(current.drafts),
        tone: current.drafts > 5 ? 'bad' : current.drafts > 0 ? 'watch' : 'good',
      })
    }
    const finished = noShows.completed + noShows.noShow
    if (finished > 0) {
      const rate = noShows.noShow / finished
      const before = noShowsBefore.completed + noShowsBefore.noShow
      const previousRate = before > 0 ? noShowsBefore.noShow / before : null
      facts.push({
        id: 'no_show_rate',
        label: `No-show rate, last ${NO_SHOW_DAYS} days`,
        value:
          percent(rate) +
          (previousRate === null ? '' : ` (${percent(previousRate)} in the ${NO_SHOW_DAYS} days before)`),
        tone: rate > 0.12 ? 'bad' : rate > 0.08 ? 'watch' : 'good',
      })
    }
    if (retention) {
      facts.push({
        id: 'lapsed_clients',
        label: 'Clients last seen one to two years ago with nothing booked',
        value: `${retention.lapsedClients} of ${retention.activeClients + retention.lapsedClients}${
          retention.lapsedRate === null ? '' : ` (${percent(retention.lapsedRate)})`
        }`,
        tone:
          (retention.lapsedRate ?? 0) > 0.25 ? 'bad' : (retention.lapsedRate ?? 0) > 0.12 ? 'watch' : 'good',
      })
    }
    for (const finding of findings ?? [])
      facts.push({
        id: `week_${finding.metric}`,
        label: METRIC_LABEL[finding.metric],
        value: `${finding.value}, usually about ${Math.round(finding.expected)}`,
        tone:
          (finding.metric === 'no_shows' || finding.metric === 'cancellations') ===
          (finding.direction === 'up')
            ? 'bad'
            : 'good',
      })
    return { facts, complete: current !== null && retention !== null && findings !== null }
  }

  private async build(
    clinicId: string,
    clinicName: string,
  ): Promise<{ briefing: Briefing; complete: boolean }> {
    const { facts, complete } = await this.gather(clinicId)
    const base = { clinicId, clinicName, generatedAt: this.clock.now(), facts }
    if (facts.length === 0)
      return {
        briefing: { ...base, headline: 'Not enough data for a briefing yet.', items: [], writtenBy: 'rules' },
        complete,
      }
    try {
      return {
        briefing: { ...base, ...(await this.agent.write(clinicName, facts)), writtenBy: 'model' },
        complete,
      }
    } catch {
      return { briefing: { ...base, ...ruleBriefing(facts), writtenBy: 'rules' }, complete: false }
    }
  }
}

const TONE_ORDER: Record<BriefingTone, number> = { bad: 0, watch: 1, good: 2 }

export function ruleBriefing(facts: BriefingFact[]): { headline: string; items: BriefingItem[] } {
  const ordered = [...facts].sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
  const items = ordered
    .slice(0, 5)
    .map((fact) => ({ text: `${fact.label}: ${fact.value}.`, facts: [fact.id], tone: fact.tone }))
  const top = ordered[0]
  return { headline: top ? `${top.label}: ${top.value}.` : 'Nothing stands out.', items }
}
