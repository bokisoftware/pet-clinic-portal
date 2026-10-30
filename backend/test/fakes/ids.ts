import { randomUUID } from 'node:crypto'

export function baseRow(now = new Date()): { id: string; createdAt: Date; updatedAt: Date } {
  return { id: randomUUID(), createdAt: now, updatedAt: now }
}
