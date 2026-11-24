import { NO_INVOICES, type InvoiceSource } from '../../common/clients/billing-client.js';
import type { DemoConfig } from '../../common/config.js';
import { DEMO_ACTIVITY } from './demo-guard.js';
import {
  BusyError,
  DemoSessionEndedError,
  ForbiddenError,
  RateLimitError,
} from '../../common/http/errors.js';
import { DAY_MS, HOUR_MS, MINUTE_MS, type Clock } from '../../common/time.js';
import type { HumanCheck } from './turnstile.js';
import type { DemoRepo, DemoSessionView } from './demo.repository.js';
import type { ClinicOutboxRepo, OutboxSummary } from '../platform-events/outbox.repository.js';
import type { TutorialProgress } from '../../db/schema/demo.js';
import type {
  DEMO_ROLES,
  SANDBOX_EVENT_STATUSES,
  DemoConfigResponse,
  DemoSessionResponse,
  SandboxEvent as SandboxEventSchema,
} from './demo.schema.js';
import type { TutorialState } from '../../common/vocabulary.js';
import type { Static } from '@sinclair/typebox';

export const RESET_HOUR_UTC = 3;
const LIVE_CHECK_MS = MINUTE_MS;
const MAX_CACHED_SESSIONS = 5000;
export const SANDBOX_EVENTS_LIMIT = 30;
const TRACE_ID = /^00-([0-9a-f]{32})-[0-9a-f]{16}-[0-9a-f]{2}$/;

const NO_OUTBOX: ClinicOutboxRepo = { recentForClinic: async () => [] };

export interface DemoSockets {
  disconnectDemo(sessionId: string): void;
}

export type DemoEnding = { holdMs: number; sockets: DemoSockets };

const NO_ENDING: DemoEnding = { holdMs: 0, sockets: { disconnectDemo: () => {} } };

export type DemoRole = (typeof DEMO_ROLES)[number];
export type DemoPublicConfig = Static<typeof DemoConfigResponse>;
export type DemoStart = { sessionId: string; userId: string };
export type DemoSessionInfo = Omit<Static<typeof DemoSessionResponse>, 'aiCallsLeft' | 'aiExhausted'>;

export type ScenarioProgress = Record<string, boolean>;

export type SandboxEventStatus = (typeof SANDBOX_EVENT_STATUSES)[number];
export type SandboxEvent = Static<typeof SandboxEventSchema>;

function toSandboxEvent(event: OutboxSummary): SandboxEvent {
  const status = sandboxStatus(event);
  return {
    id: event.id,
    type: event.type,
    topic: event.topic,
    createdAt: event.createdAt,
    status,
    traceId: TRACE_ID.exec(event.traceparent ?? '')?.[1] ?? null,
  };
}

export function nextReset(now: Date): Date {
  const reset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), RESET_HOUR_UTC));
  return reset > now ? reset : new Date(reset.getTime() + DAY_MS);
}

export type DemoDeps = {
  repo: DemoRepo;
  config: DemoConfig;
  human: HumanCheck;
  clock: Clock;
  invoices?: InvoiceSource;
  outbox?: ClinicOutboxRepo;
  ending?: DemoEnding;
};

export class DemoService {
  private readonly invoices: InvoiceSource;
  private readonly outbox: ClinicOutboxRepo;
  private readonly ending: DemoEnding;
  private readonly liveChecks = new Map<string, { live: boolean; at: number }>();

  constructor(private readonly deps: DemoDeps) {
    this.invoices = deps.invoices ?? NO_INVOICES;
    this.outbox = deps.outbox ?? NO_OUTBOX;
    this.ending = deps.ending ?? NO_ENDING;
  }

  async events(sessionId: string): Promise<SandboxEvent[]> {
    const view = await this.live(sessionId);
    const events = await this.outbox.recentForClinic(view.sandbox.clinicId, SANDBOX_EVENTS_LIMIT);
    return events.map(toSandboxEvent);
  }

  async scenarios(sessionId: string): Promise<ScenarioProgress> {
    const view = await this.live(sessionId);
    const since = view.session.createdAt;
    const activity = await this.deps.repo.activity(view.sandbox.clinicId, view.sandbox.ownerUserId, since);
    const invoices = activity.bookedPetId ? await this.invoices.recentForPet(activity.bookedPetId) : [];
    const after = (at: string | null) => at !== null && Date.parse(at) >= since.getTime();
    const tracked = Object.values(DEMO_ACTIVITY).flatMap((routes) => Object.values(routes));
    return {
      ...Object.fromEntries(tracked.map((key) => [key, view.session.activity[key] === true])),
      'visit.booked': activity.bookedPetId !== null,
      'visit.confirmed': activity.confirmed,
      'visit.completed': activity.completed,
      'visit.invoiced': invoices.some((invoice) => after(invoice.issuedAt)),
      'visit.paid': invoices.some((invoice) => after(invoice.paidAt)),
      'import.added': activity.imported,
      'messages.owner': activity.ownerWrote,
      'messages.vet': activity.vetReplied,
    };
  }

  publicConfig(): DemoPublicConfig {
    return {
      enabled: this.deps.config.enabled,
      turnstileSiteKey: this.deps.config.turnstileSiteKey || null,
      resetHourUtc: RESET_HOUR_UTC,
      leaseMinutes: Math.round(this.deps.config.leaseMs / MINUTE_MS),
    };
  }

  async start(ip: string, ipGroup: string, humanToken: string | undefined): Promise<DemoStart> {
    if (!this.deps.config.enabled) throw new ForbiddenError('The demo is not available right now.');
    if (!(await this.deps.human.verify(humanToken, ip)))
      throw new ForbiddenError('The human check did not pass. Reload the page and try again.');
    const now = this.deps.clock.now();
    if (
      (await this.deps.repo.sessionsSince(ipGroup, new Date(now.getTime() - HOUR_MS))) >=
      this.deps.config.sessionsPerIpHour
    )
      throw new RateLimitError('Too many demo sessions from your network this hour. Try again later.');
    const leased = await this.deps.repo.lease(ipGroup, now, this.deps.config.leaseMs, this.ending.holdMs);
    if (!leased)
      throw new BusyError('The demo is busy: every demo clinic is in use. Try again in a few minutes.');
    this.liveChecks.set(leased.session.id, { live: true, at: now.getTime() });
    return { sessionId: leased.session.id, userId: leased.sandbox.vetUserId };
  }

  async end(sessionId: string): Promise<void> {
    await this.deps.repo.release(sessionId, this.deps.clock.now(), this.ending.holdMs);
    this.liveChecks.delete(sessionId);
    this.ending.sockets.disconnectDemo(sessionId);
  }

  async isLive(sessionId: string): Promise<boolean> {
    const now = this.deps.clock.now();
    const cached = this.liveChecks.get(sessionId);
    if (cached && now.getTime() - cached.at < LIVE_CHECK_MS) return cached.live;
    const live = await this.deps.repo.touch(sessionId, now, this.deps.config.leaseMs, this.ending.holdMs);
    if (this.liveChecks.size > MAX_CACHED_SESSIONS) this.liveChecks.clear();
    this.liveChecks.set(sessionId, { live, at: now.getTime() });
    if (!live) this.ending.sockets.disconnectDemo(sessionId);
    return live;
  }

  async isOpen(sessionId: string): Promise<boolean> {
    const view = await this.deps.repo.find(sessionId);
    return view !== undefined && this.isCurrent(view, sessionId);
  }

  async isSandboxClinic(clinicId: string): Promise<boolean> {
    return this.deps.repo.isSandbox(clinicId);
  }

  async userFor(sessionId: string, role: DemoRole): Promise<string> {
    const view = await this.live(sessionId);
    return role === 'owner' ? view.sandbox.ownerUserId : view.sandbox.vetUserId;
  }

  async mark(sessionId: string, key: string): Promise<void> {
    await this.deps.repo.addActivity(sessionId, key);
  }

  async info(sessionId: string): Promise<DemoSessionInfo> {
    const view = await this.live(sessionId);
    return {
      clinicName: view.clinicName,
      clinicSlug: view.clinicSlug,
      expiresAt: view.session.expiresAt,
      resetsAt: nextReset(this.deps.clock.now()),
      tutorial: view.session.tutorial,
    };
  }

  async saveTutorial(
    sessionId: string,
    portal: string,
    state: TutorialState | null,
  ): Promise<TutorialProgress> {
    const view = await this.live(sessionId);
    const progress: TutorialProgress = { ...view.session.tutorial };
    if (state === null) delete progress[portal];
    else progress[portal] = state;
    await this.deps.repo.setTutorial(sessionId, progress);
    return progress;
  }

  private async live(sessionId: string): Promise<DemoSessionView> {
    const view = await this.deps.repo.find(sessionId);
    if (!view || !this.isCurrent(view, sessionId)) throw new DemoSessionEndedError();
    return view;
  }

  private isCurrent(view: DemoSessionView, sessionId: string): boolean {
    return view.sandbox.sessionId === sessionId && view.session.expiresAt > this.deps.clock.now();
  }
}

function sandboxStatus(event: OutboxSummary): SandboxEventStatus {
  if (event.publishedAt !== null) return 'published';
  return event.deadAt !== null ? 'failed' : 'pending';
}
