import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { rateLimitHits } from '../../db/schema/rate-limits.js';

export interface RateLimitsRepo {
  count(bucket: string, key: string, since: Date): Promise<number>;
  add(bucket: string, key: string, at: Date): Promise<void>;
  reset(bucket: string, key: string): Promise<void>;
  deleteBefore(before: Date): Promise<number>;
}

export class RateLimitsRepository implements RateLimitsRepo {
  constructor(private readonly db: Db) {}

  async count(bucket: string, key: string, since: Date): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(rateLimitHits)
      .where(and(eq(rateLimitHits.bucket, bucket), eq(rateLimitHits.key, key), gt(rateLimitHits.at, since)));
    return row?.n ?? 0;
  }

  async add(bucket: string, key: string, at: Date): Promise<void> {
    await this.db.insert(rateLimitHits).values({ bucket, key, at });
  }

  async reset(bucket: string, key: string): Promise<void> {
    await this.db
      .delete(rateLimitHits)
      .where(and(eq(rateLimitHits.bucket, bucket), eq(rateLimitHits.key, key)));
  }

  async deleteBefore(before: Date): Promise<number> {
    const removed = await this.db
      .delete(rateLimitHits)
      .where(lt(rateLimitHits.at, before))
      .returning({ id: rateLimitHits.id });
    return removed.length;
  }
}
