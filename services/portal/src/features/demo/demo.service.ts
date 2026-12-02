import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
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
import type { TutorialProgress } from '../../db/schema/demo.js';
import type { DEMO_ROLES, DemoConfigResponse, DemoSessionResponse } from './demo.schema.js';
import type { TutorialState } from '../../domain/vocabulary.js';
import type { Static } from '@sinclair/typebox';

const RESET_HOUR_UTC = 3;
const LIVE_CHECK_MS = MINUTE_MS;
const MAX_CACHED_SESSIONS = 5000;

interface DemoSockets {
  disconnectDemo(sessionId: string): void;
}

export type DemoEnding = { holdMs: number; sockets: DemoSockets };

type SandboxRebuilder = (clinicId: string, now: Date) => Promise<unknown>;

const NO_ENDING: DemoEnding = { holdMs: 0, sockets: { disconnectDemo: () => {} } };

export type DemoRole = (typeof DEMO_ROLES)[number];
export type DemoPublicConfig = Static<typeof DemoConfigResponse>;
export type DemoStart = { sessionId: string; userId: string };
export type DemoSessionInfo = Omit<Static<typeof DemoSessionResponse>, 'aiCallsLeft' | 'aiExhausted'>;

export type ScenarioProgress = Record<string, boolean>;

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
  ending?: DemoEnding;
  rebuild?: SandboxRebuilder;
  log?: WarnLogger;
};

const MAX_REBUILD_WAITS = 12;

export class DemoService {
  private readonly invoices: InvoiceSource;
  private readonly ending: DemoEnding;
  private readonly liveChecks = new Map<string, { live: boolean; at: number }>();
  private sweeping: Promise<number> | null = null;
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly deps: DemoDeps) {
    this.invoices = deps.invoices ?? NO_INVOICES;
    this.ending = deps.ending ?? NO_ENDING;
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
      inbox: this.deps.config.inbox,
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
    const lease = () => this.deps.repo.lease(ipGroup, now, this.deps.config.leaseMs, this.ending.holdMs);
    const leased = (await lease()) ?? (await this.leaseAfterRebuild(lease));
    if (!leased)
      throw new BusyError('The demo is busy: every demo clinic is in use. Try again in a few minutes.');
    this.liveChecks.set(leased.session.id, { live: true, at: now.getTime() });
    this.rebuildBehind();
    return { sessionId: leased.session.id, userId: leased.sandbox.vetUserId };
  }

  async end(sessionId: string): Promise<void> {
    await this.deps.repo.release(sessionId, this.deps.clock.now(), this.ending.holdMs);
    this.liveChecks.delete(sessionId);
    this.ending.sockets.disconnectDemo(sessionId);
    this.rebuildBehind();
  }

  async idle(): Promise<void> {
    await this.sweeping?.catch(() => 0);
  }

  private rebuildBehind(): void {
    void this.rebuildUsed().catch(() => 0);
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

  async rebuildUsed(): Promise<number> {
    this.sweeping ??= this.sweep().finally(() => {
      this.sweeping = null;
    });
    return this.sweeping;
  }

  private async leaseAfterRebuild<T>(lease: () => Promise<T | null | undefined>): Promise<T | null> {
    for (let attempt = 0; attempt < MAX_REBUILD_WAITS; attempt += 1) {
      const rebuilt = new Promise<void>((resolve) => {
        this.waiting.push(resolve);
      });
      const swept = this.rebuildUsed().catch(() => 0);
      const outcome = await Promise.race([
        rebuilt.then(() => 'one' as const),
        swept.then((count) => (count === 0 ? ('none' as const) : ('all' as const))),
      ]);
      const leased = await lease();
      if (leased) return leased;
      if (outcome === 'none') return null;
    }
    return null;
  }

  private wake(): void {
    for (const resolve of this.waiting.splice(0)) resolve();
  }

  private async sweep(): Promise<number> {
    const rebuild = this.deps.rebuild;
    if (!rebuild) {
      this.wake();
      return 0;
    }
    const now = this.deps.clock.now();
    const used = await this.deps.repo.used(now);
    try {
      for (const clinicId of used) {
        await rebuild(clinicId, now);
        await this.deps.repo.markRebuilt(clinicId);
        this.wake();
      }
    } catch (err) {
      (this.deps.log ?? silentLogger).warn({ err }, 'A used demo clinic could not be rebuilt');
      throw err;
    } finally {
      this.wake();
    }
    return used.length;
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
