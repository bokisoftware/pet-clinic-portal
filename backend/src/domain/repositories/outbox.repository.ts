import { and, asc, inArray, isNull, sql } from 'drizzle-orm'
import type { Db } from '../db.js'
import { consumedEvents, outboxEvents, type OutboxEvent } from '../schema/outbox.js'

export type PendingBatchResult = { published: number }

export interface OutboxRepo {
  publishPending(
    limit: number,
    publish: (events: OutboxEvent[]) => Promise<void>,
  ): Promise<PendingBatchResult>
  recordFailure(error: string): Promise<void>
  countPending(): Promise<number>
}

export interface ConsumedEventsRepo {
  markConsumed(id: string, type: string): Promise<boolean>
}

const MAX_ERROR_LENGTH = 2000

export class OutboxRepository implements OutboxRepo, ConsumedEventsRepo {
  constructor(private readonly db: Db) {}

  async publishPending(
    limit: number,
    publish: (events: OutboxEvent[]) => Promise<void>,
  ): Promise<PendingBatchResult> {
    return this.db.transaction(async (tx) => {
      const pending = await tx
        .select()
        .from(outboxEvents)
        .where(isNull(outboxEvents.publishedAt))
        .orderBy(asc(outboxEvents.sequence))
        .limit(limit)
        .for('update', { skipLocked: true })
      if (pending.length === 0) return { published: 0 }
      await publish(pending)
      await tx
        .update(outboxEvents)
        .set({ publishedAt: sql`now()` })
        .where(
          inArray(
            outboxEvents.id,
            pending.map((event) => event.id),
          ),
        )
      return { published: pending.length }
    })
  }

  async recordFailure(error: string): Promise<void> {
    const [oldest] = await this.db
      .select({ sequence: outboxEvents.sequence })
      .from(outboxEvents)
      .where(isNull(outboxEvents.publishedAt))
      .orderBy(asc(outboxEvents.sequence))
      .limit(1)
    if (!oldest) return
    await this.db
      .update(outboxEvents)
      .set({ attempts: sql`${outboxEvents.attempts} + 1`, lastError: error.slice(0, MAX_ERROR_LENGTH) })
      .where(and(isNull(outboxEvents.publishedAt), sql`${outboxEvents.sequence} = ${oldest.sequence}`))
  }

  async countPending(): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(outboxEvents)
      .where(isNull(outboxEvents.publishedAt))
    return row?.n ?? 0
  }

  async markConsumed(id: string, type: string): Promise<boolean> {
    const inserted = await this.db
      .insert(consumedEvents)
      .values({ id, type })
      .onConflictDoNothing()
      .returning({ id: consumedEvents.id })
    return inserted.length > 0
  }
}
export type { OutboxEvent } from '../schema/outbox.js'
