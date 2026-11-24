import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClock } from '../../../test/fakes/clock.js';
import { FakeDemoRepository } from '../../../test/fakes/demo.repository.js';
import { AiBudgetService } from './ai-budget.service.js';

const budgets = { sessionCalls: 3, ipDailyCalls: 4, dailyCalls: 100, dailyUsd: 1 };

describe('AiBudgetService', () => {
  let repo: FakeDemoRepository;
  let budget: AiBudgetService;
  let sessionId: string;

  beforeEach(async () => {
    repo = new FakeDemoRepository();
    repo.addSandbox('clinic-a', 'vet-a', 'owner-a');
    repo.addSandbox('clinic-b', 'vet-b', 'owner-b');
    const clock = new FakeClock(new Date('2026-11-01T10:00:00.000Z'));
    budget = new AiBudgetService(repo, budgets, clock);
    sessionId = (await repo.lease('group', clock.now(), 60_000, 0))?.session.id ?? '';
  });

  const context = (id: string | null, ipGroup = 'group') => ({
    demoSessionId: id,
    ipGroup,
    aiFallback: false,
  });

  it('counts calls per session until the session budget is spent', async () => {
    for (let i = 0; i < 3; i++) {
      expect(await budget.allow(context(sessionId))).toBe(true);
      await budget.spend(context(sessionId));
    }
    expect(await budget.allow(context(sessionId))).toBe(false);
    expect(await budget.left(sessionId, 'group')).toEqual({ calls: 0, exhausted: true });
  });

  it('caps a network per day across its sessions', async () => {
    const other = (await repo.lease('group', new Date('2026-11-01T10:00:00Z'), 60_000, 0))?.session.id ?? '';
    for (let i = 0; i < 3; i++) await budget.spend(context(sessionId));
    await budget.spend(context(other));
    expect(await budget.left(other, 'group')).toEqual({ calls: 0, exhausted: true });
  });

  it('stops every caller once the global calls or dollars are spent', async () => {
    expect(await budget.allow(context(null))).toBe(true);
    repo.spend = { calls: 100, costUsd: 0.2 };
    expect(await budget.allow(context(null))).toBe(false);
    repo.spend = { calls: 1, costUsd: 1.01 };
    expect(await budget.allow(undefined)).toBe(false);
  });

  it('does not count calls outside a demo session against any visitor', async () => {
    await budget.spend(context(null));
    await budget.spend(undefined);
    expect(await repo.ipCalls('group', '2026-11-01')).toBe(0);
  });
});
