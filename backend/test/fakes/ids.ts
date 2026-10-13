import { randomUUID } from 'node:crypto'

/** Fills the columns every table has so fakes return rows shaped like Drizzle's $inferSelect. */
export function baseRow(now = new Date()): { id: string; createdAt: Date; updatedAt: Date } {
  return { id: randomUUID(), createdAt: now, updatedAt: now }
}
