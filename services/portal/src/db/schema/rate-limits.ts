import { bigserial, index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const rateLimitHits = pgTable(
  'rate_limit_hits',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    bucket: text('bucket').notNull(),
    key: text('key').notNull(),
    at: timestamp('at', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('rate_limit_hits_bucket_key_at_idx').on(t.bucket, t.key, t.at),
    index('rate_limit_hits_at_idx').on(t.at),
  ],
);

export type RateLimitHit = typeof rateLimitHits.$inferSelect;
