import { randomUUID } from 'node:crypto';

export function baseRow(now = new Date()): { id: string; createdAt: Date; updatedAt: Date } {
  return { id: randomUUID(), createdAt: now, updatedAt: now };
}

export function stripUndefined<T extends object>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) Object.assign(out, { [k]: v });
  }
  return out;
}
