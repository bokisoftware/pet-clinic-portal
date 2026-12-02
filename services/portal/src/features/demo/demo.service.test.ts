import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeDemoRepository } from '../../../test/fakes/demo.repository.js';
import type { DemoConfig } from '../../common/config.js';
import { BusyError, ForbiddenError, RateLimitError, UnauthorizedError } from '../../common/http/errors.js';
import type { HumanCheck } from './turnstile.js';
import { DemoService, nextReset } from './demo.service.js';

const LEASE_MS = 2 * 60 * 60 * 1000;
const config: DemoConfig = {
  enabled: true,
  leaseMs: LEASE_MS,
  sessionsPerIpHour: 2,
  sandboxes: 10,
  inbox: true,
  ipSalt: 'salt',
  trustCfIp: false,
  budgets: { sessionCalls: 5, ipDailyCalls: 10, dailyCalls: 100, dailyUsd: 1 },
  turnstileSiteKey: '',
  turnstileSecret: '',
};

class ScriptedHumanCheck implements HumanCheck {
  readonly required = true;
  pass = true;
  async verify(): Promise<boolean> {
    return this.pass;
  }
}

describe('DemoService', () => {
  let repo: FakeDemoRepository;
  let clock: FakeClock;
  let human: ScriptedHumanCheck;
  let service: DemoService;
  let rebuilt: string[];

  beforeEach(() => {
    rebuilt = [];
    repo = new FakeDemoRepository();
    repo.addSandbox('clinic-a', 'vet-a', 'owner-a');
    repo.addSandbox('clinic-b', 'vet-b', 'owner-b');
    clock = new FakeClock(new Date('2026-11-01T10:00:00.000Z'));
    human = new ScriptedHumanCheck();
    service = new DemoService({
      repo,
      config,
      human,
      clock,
      rebuild: async (clinicId) => {
        rebuilt.push(clinicId);
      },
    });
  });

  it('leases a free sandbox and signs the visitor in as its vet', async () => {
    const started = await service.start('203.0.113.7', 'group-1', 'token');
    expect(started.userId).toBe('vet-a');
    expect(await service.userFor(started.sessionId, 'owner')).toBe('owner-a');
    expect(await service.isLive(started.sessionId)).toBe(true);
  });

  it('says the demo is busy when every sandbox is leased', async () => {
    await service.start('ip', 'g1', 't');
    await service.start('ip', 'g2', 't');
    await expect(service.start('ip', 'g3', 't')).rejects.toBeInstanceOf(BusyError);
  });

  it('limits new sessions per network per hour', async () => {
    repo.addSandbox('clinic-c', 'vet-c', 'owner-c');
    await service.start('ip', 'same', 't');
    await service.start('ip', 'same', 't');
    await expect(service.start('ip', 'same', 't')).rejects.toBeInstanceOf(RateLimitError);
    clock.advance(61 * 60 * 1000);
    await expect(service.start('ip', 'same', 't')).resolves.toMatchObject({ userId: 'vet-c' });
  });

  it('refuses a failed human check and a server without demo mode', async () => {
    human.pass = false;
    await expect(service.start('ip', 'g', undefined)).rejects.toBeInstanceOf(ForbiddenError);
    const off = new DemoService({ repo, config: { ...config, enabled: false }, human, clock });
    await expect(off.start('ip', 'g', 't')).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('slides the lease while the visitor is active and ends it after two idle hours', async () => {
    const { sessionId } = await service.start('ip', 'g', 't');
    clock.advance(LEASE_MS - 60_000);
    expect(await service.isLive(sessionId)).toBe(true);
    clock.advance(LEASE_MS - 60_000);
    expect(await service.isLive(sessionId)).toBe(true);
    clock.advance(LEASE_MS + 1);
    expect(await service.isLive(sessionId)).toBe(false);
    await expect(service.userFor(sessionId, 'vet')).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('hands the first rebuilt sandbox to the next visitor, ends the old session and rebuilds the rest behind them', async () => {
    const first = await service.start('ip', 'g1', 't');
    await service.start('ip', 'g2', 't');
    clock.advance(LEASE_MS + 1);
    const next = await service.start('ip', 'g3', 't');
    expect(next.userId).toBe('vet-a');
    await service.rebuildUsed();
    expect(rebuilt).toEqual(['clinic-a', 'clinic-b']);
    await expect(service.info(first.sessionId)).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('logs a rebuild that fails', async () => {
    const failure = new Error('rebuild failed');
    const warnings: unknown[][] = [];
    const failing = new DemoService({
      repo,
      config,
      human,
      clock,
      rebuild: async () => {
        throw failure;
      },
      log: { warn: (...args: unknown[]) => warnings.push(args) },
    });
    const first = await failing.start('ip', 'g1', 't');
    await failing.end(first.sessionId);
    await failing.idle();
    clock.advance(1000);
    await expect(failing.rebuildUsed()).rejects.toBe(failure);
    expect(warnings).toEqual([[{ err: failure }, 'A used demo clinic could not be rebuilt']]);
  });

  it('never rebuilds a clinic that is still in use', async () => {
    await service.start('ip', 'g1', 't');
    expect(await service.rebuildUsed()).toBe(0);
    expect(rebuilt).toEqual([]);
  });

  describe('while old access tokens can still be used', () => {
    const HOLD_MS = 15 * 60 * 1000;
    let ended: string[];
    let held: DemoService;

    beforeEach(() => {
      ended = [];
      held = new DemoService({
        repo,
        config,
        human,
        clock,
        ending: { holdMs: HOLD_MS, sockets: { disconnectDemo: (sessionId) => ended.push(sessionId) } },
        rebuild: async () => undefined,
      });
    });

    it('keeps an ended sandbox out of the pool for the access-token lifetime and drops its sockets', async () => {
      const first = await held.start('ip', 'g1', 't');
      await held.start('ip', 'g2', 't');
      await held.end(first.sessionId);
      expect(ended).toEqual([first.sessionId]);
      expect(await held.isOpen(first.sessionId)).toBe(false);
      expect(await held.isLive(first.sessionId)).toBe(false);
      await expect(held.start('ip', 'g3', 't')).rejects.toBeInstanceOf(BusyError);
      clock.advance(HOLD_MS - 1000);
      await expect(held.start('ip', 'g3', 't')).rejects.toBeInstanceOf(BusyError);
      clock.advance(2000);
      await held.rebuildUsed();
      expect((await held.start('ip', 'g3', 't')).userId).toBe('vet-a');
    });

    it('holds an expired sandbox the same way and does not revive the old session', async () => {
      const first = await held.start('ip', 'g1', 't');
      await held.start('ip', 'g2', 't');
      clock.advance(LEASE_MS + 1);
      expect(await held.isOpen(first.sessionId)).toBe(false);
      expect(await held.isLive(first.sessionId)).toBe(false);
      expect(ended).toEqual([first.sessionId]);
      await expect(held.start('ip', 'g3', 't')).rejects.toBeInstanceOf(BusyError);
      clock.advance(HOLD_MS);
      await held.rebuildUsed();
      expect((await held.start('ip', 'g3', 't')).userId).toBe('vet-a');
      expect(await held.isLive(first.sessionId)).toBe(false);
    });

    it('knows which clinics are demo sandboxes', async () => {
      expect(await held.isSandboxClinic('clinic-a')).toBe(true);
      expect(await held.isSandboxClinic('clinic-z')).toBe(false);
    });
  });

  it('remembers finished and skipped tours and restarts them', async () => {
    const { sessionId } = await service.start('ip', 'g', 't');
    expect(await service.saveTutorial(sessionId, 'vet', 'finished')).toEqual({ vet: 'finished' });
    expect(await service.saveTutorial(sessionId, 'owner', 'skipped')).toEqual({
      vet: 'finished',
      owner: 'skipped',
    });
    expect(await service.saveTutorial(sessionId, 'vet', null)).toEqual({ owner: 'skipped' });
    expect((await service.info(sessionId)).tutorial).toEqual({ owner: 'skipped' });
  });

  it('signs the admin role in as the sandbox manager and remembers the admin tour', async () => {
    const { sessionId } = await service.start('ip', 'g', 't');
    expect(await service.userFor(sessionId, 'admin')).toBe('vet-a');
    expect(await service.saveTutorial(sessionId, 'admin', 'finished')).toEqual({ admin: 'finished' });
  });

  it('ticks admin steps off from the activity recorded for the session only', async () => {
    const first = (await service.start('ip', 'g', 't')).sessionId;
    const second = (await service.start('ip', 'g', 't')).sessionId;
    expect(await service.scenarios(first)).toMatchObject({
      'admin.briefing': false,
      'admin.asked': false,
      'admin.campaign.drafted': false,
      'admin.team': false,
      'admin.settings': false,
    });
    await service.mark(first, 'admin.briefing');
    await service.mark(first, 'admin.asked');
    expect(await service.scenarios(first)).toMatchObject({
      'admin.briefing': true,
      'admin.asked': true,
      'admin.team': false,
    });
    expect(await service.scenarios(second)).toMatchObject({ 'admin.briefing': false });
  });

  it('reports its public settings and the next 03:00 UTC reset', () => {
    expect(service.publicConfig()).toEqual({
      enabled: true,
      turnstileSiteKey: null,
      resetHourUtc: 3,
      leaseMinutes: 120,
      inbox: true,
    });
    expect(nextReset(new Date('2026-11-01T02:00:00Z')).toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(nextReset(new Date('2026-11-01T03:00:00Z')).toISOString()).toBe('2026-11-02T03:00:00.000Z');
  });

  it('ticks the invoice steps from billing for the pet the visitor booked', async () => {
    const invoices = {
      recentForPet: async (petId: string) =>
        petId === 'pet-1'
          ? [
              {
                number: 'A-1',
                status: 'paid',
                total: '45.00',
                issuedAt: '2026-11-01T10:30:00Z',
                paidAt: '2026-11-01T10:40:00Z',
              },
              {
                number: 'A-0',
                status: 'paid',
                total: '45.00',
                issuedAt: '2026-10-01T10:30:00Z',
                paidAt: '2026-10-02T10:40:00Z',
              },
            ]
          : [],
      summary: async () => null,
    };
    const withBilling = new DemoService({ repo, config, human, clock, invoices });
    const { sessionId } = await withBilling.start('ip', 'g', 't');
    expect(await withBilling.scenarios(sessionId)).toMatchObject({
      'visit.booked': false,
      'visit.paid': false,
    });
    repo.sandboxActivity = {
      ...repo.sandboxActivity,
      bookedPetId: 'pet-1',
      confirmed: true,
      completed: true,
    };
    expect(await withBilling.scenarios(sessionId)).toMatchObject({
      'visit.booked': true,
      'visit.completed': true,
      'visit.invoiced': true,
      'visit.paid': true,
    });
  });
});
