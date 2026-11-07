import { bigint, date, doublePrecision, integer, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';

export const aiUsage = pgTable(
  'ai_usage',
  {
    day: date('day').notNull(),
    provider: text('provider').notNull(),
    kind: text('kind').notNull(),
    calls: integer('calls').notNull(),
    inputTokens: bigint('input_tokens', { mode: 'number' }).notNull(),
    outputTokens: bigint('output_tokens', { mode: 'number' }).notNull(),
    costUsd: doublePrecision('cost_usd').notNull(),
  },
  (table) => [primaryKey({ columns: [table.day, table.provider, table.kind] })],
);

export type AiUsageRow = typeof aiUsage.$inferSelect;
