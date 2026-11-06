import { sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { aiUsage } from '../../db/schema/ai-usage.js';

export type UsageEntry = {
  kind: 'chat' | 'embed' | 'rerank';
  inputTokens: number;
  outputTokens: number;
  costUsd: number | null;
};

export interface AiUsageRepo {
  record(day: string, provider: string, usage: UsageEntry): Promise<void>;
}

export class AiUsageRepository implements AiUsageRepo {
  constructor(private readonly db: Db) {}

  async record(day: string, provider: string, usage: UsageEntry): Promise<void> {
    await this.db
      .insert(aiUsage)
      .values({
        day,
        provider,
        kind: usage.kind,
        calls: 1,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        costUsd: usage.costUsd ?? 0,
      })
      .onConflictDoUpdate({
        target: [aiUsage.day, aiUsage.provider, aiUsage.kind],
        set: {
          calls: sql`${aiUsage.calls} + 1`,
          inputTokens: sql`${aiUsage.inputTokens} + excluded.input_tokens`,
          outputTokens: sql`${aiUsage.outputTokens} + excluded.output_tokens`,
          costUsd: sql`${aiUsage.costUsd} + excluded.cost_usd`,
        },
      });
  }
}
