import type { AiBudget } from '../common/ai/budgeted.provider.js';
import type { AiBudgets } from '../common/config.js';
import type { RequestContext } from '../common/request-context.js';
import { utcDateIso, type Clock } from '../common/time.js';
import type { DemoRepo } from '../domain/repositories/demo.repository.js';

export type BudgetLeft = { calls: number; exhausted: boolean };

export class AiBudgetService implements AiBudget {
  constructor(
    private readonly demo: DemoRepo,
    private readonly budgets: AiBudgets,
    private readonly clock: Clock,
  ) {}

  private today(): string {
    return utcDateIso(this.clock.now());
  }

  async allow(context: RequestContext | undefined): Promise<boolean> {
    return (await this.left(context?.demoSessionId ?? null, context?.ipGroup ?? null)).calls > 0;
  }

  async spend(context: RequestContext | undefined): Promise<void> {
    if (context?.demoSessionId)
      await this.demo.addAiCall(context.demoSessionId, context.ipGroup, this.today());
  }

  async left(sessionId: string | null, ipGroup: string | null): Promise<BudgetLeft> {
    const day = this.today();
    const spend = await this.demo.dailySpend(day);
    const limits = [this.budgets.dailyCalls - spend.calls];
    if (spend.costUsd >= this.budgets.dailyUsd) limits.push(0);
    if (sessionId !== null) {
      const session = await this.demo.find(sessionId);
      limits.push(this.budgets.sessionCalls - (session?.session.aiCalls ?? this.budgets.sessionCalls));
      if (ipGroup !== null) limits.push(this.budgets.ipDailyCalls - (await this.demo.ipCalls(ipGroup, day)));
    }
    const calls = Math.max(0, Math.min(...limits));
    return { calls, exhausted: calls === 0 };
  }
}
