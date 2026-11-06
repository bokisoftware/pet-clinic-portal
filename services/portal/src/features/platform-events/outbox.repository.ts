import { and, asc, desc, inArray, isNull, lt, sql } from 'drizzle-orm';
import { errorMessage } from '../../common/http/errors.js';
import type { Db } from '../../db/connection.js';
import { consumedEvents, outboxEvents, type OutboxEvent } from '../../db/schema/outbox.js';

export type PendingBatchResult = { published: number };

export type OutboxSummary = {
  id: string;
  type: string;
  topic: string;
  createdAt: Date;
  publishedAt: Date | null;
  deadAt: Date | null;
  traceparent: string | null;
};

export interface ClinicOutboxRepo {
  recentForClinic(clinicId: string, limit: number): Promise<OutboxSummary[]>;
}

export interface OutboxRepo {
  publishPending(
    limit: number,
    publish: (events: OutboxEvent[]) => Promise<void>,
    isTransient?: (error: unknown) => boolean,
  ): Promise<PendingBatchResult>;
  countPending(): Promise<number>;
  deleteHistory(before: Date): Promise<{ published: number; consumed: number }>;
}

export interface ConsumedEventsRepo {
  markConsumed(id: string, type: string): Promise<boolean>;
}

export const ISOLATE_AFTER_ATTEMPTS = 3;
export const DEAD_AFTER_ATTEMPTS = 6;
const RELAY_LOCK = sql`hashtext('petportal.outbox.relay')`;
const MAX_ERROR_LENGTH = 2000;

const pending = and(isNull(outboxEvents.publishedAt), isNull(outboxEvents.deadAt));

export class OutboxRepository implements OutboxRepo, ConsumedEventsRepo, ClinicOutboxRepo {
  constructor(private readonly db: Db) {}

  async publishPending(
    limit: number,
    publish: (events: OutboxEvent[]) => Promise<void>,
    isTransient: (error: unknown) => boolean = () => false,
  ): Promise<PendingBatchResult> {
    let failed: { ids: string[]; error: unknown } | undefined;
    const result = await this.db.transaction(async (tx) => {
      const lock = await tx.execute(sql`select pg_try_advisory_xact_lock(${RELAY_LOCK}) as locked`);
      if (lock.rows[0]?.['locked'] !== true) return { published: 0 };
      const batch = await tx
        .select()
        .from(outboxEvents)
        .where(pending)
        .orderBy(asc(outboxEvents.sequence))
        .limit(limit);
      if (batch.length === 0) return { published: 0 };
      const isolate = (batch[0]?.attempts ?? 0) >= ISOLATE_AFTER_ATTEMPTS;
      const published: string[] = [];
      if (isolate) {
        for (const event of batch) {
          try {
            await publish([event]);
            published.push(event.id);
          } catch (error) {
            failed = { ids: [event.id], error };
            break;
          }
        }
      } else {
        try {
          await publish(batch);
          published.push(...batch.map((event) => event.id));
        } catch (error) {
          failed = { ids: batch.map((event) => event.id), error };
        }
      }
      if (published.length > 0)
        await tx
          .update(outboxEvents)
          .set({ publishedAt: sql`now()` })
          .where(inArray(outboxEvents.id, published));
      return { published: published.length };
    });
    if (failed) {
      await this.recordFailure(failed.ids, failed.error, isTransient(failed.error));
      if (result.published === 0) throw failed.error;
    }
    return result;
  }

  private async recordFailure(ids: string[], error: unknown, transient: boolean): Promise<void> {
    const message = errorMessage(error).slice(0, MAX_ERROR_LENGTH);
    await this.db
      .update(outboxEvents)
      .set({
        attempts: sql`${outboxEvents.attempts} + 1`,
        lastError: message,
        deadAt:
          ids.length === 1 && !transient
            ? sql`case when ${outboxEvents.attempts} + 1 >= ${DEAD_AFTER_ATTEMPTS} then now() else null end`
            : null,
      })
      .where(inArray(outboxEvents.id, ids));
  }

  async countPending(): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(outboxEvents)
      .where(pending);
    return row?.n ?? 0;
  }

  async deleteHistory(before: Date): Promise<{ published: number; consumed: number }> {
    const published = await this.db
      .delete(outboxEvents)
      .where(lt(outboxEvents.publishedAt, before))
      .returning({ id: outboxEvents.id });
    const consumed = await this.db
      .delete(consumedEvents)
      .where(lt(consumedEvents.consumedAt, before))
      .returning({ id: consumedEvents.id });
    return { published: published.length, consumed: consumed.length };
  }

  async recentForClinic(clinicId: string, limit: number): Promise<OutboxSummary[]> {
    return this.db
      .select({
        id: outboxEvents.id,
        type: sql<string>`${outboxEvents.envelope} ->> 'type'`,
        topic: outboxEvents.topic,
        createdAt: outboxEvents.createdAt,
        publishedAt: outboxEvents.publishedAt,
        deadAt: outboxEvents.deadAt,
        traceparent: outboxEvents.traceparent,
      })
      .from(outboxEvents)
      .where(sql`(${outboxEvents.envelope} -> 'data' ->> 'clinicId') = ${clinicId}`)
      .orderBy(desc(outboxEvents.sequence))
      .limit(limit);
  }

  async markConsumed(id: string, type: string): Promise<boolean> {
    const inserted = await this.db
      .insert(consumedEvents)
      .values({ id, type })
      .onConflictDoNothing()
      .returning({ id: consumedEvents.id });
    return inserted.length > 0;
  }
}

export type { OutboxEvent } from '../../db/schema/outbox.js';
