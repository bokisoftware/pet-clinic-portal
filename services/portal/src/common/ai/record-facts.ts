import { DAY_MS } from '../time.js';

function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  return Math.round((Date.parse(toIsoDate.slice(0, 10)) - Date.parse(fromIsoDate.slice(0, 10))) / DAY_MS);
}

export function describeAgo(occurredAt: string, today: string): string {
  const days = daysBetween(occurredAt, today);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

export function describeDue(dueDate: string, today: string): string {
  const days = daysBetween(today, dueDate);
  if (days === 0) return 'due today';
  if (days > 0) return `due in ${days} day${days === 1 ? '' : 's'}`;
  return `overdue by ${-days} day${days === -1 ? '' : 's'}`;
}

function nextDueOf(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !('nextDueAt' in data)) return null;
  return typeof data.nextDueAt === 'string' ? data.nextDueAt : null;
}

export function withDateFacts<T extends { occurredAt: string; data: unknown }>(
  record: T,
  today: string,
): T & { when: string; due?: string } {
  const nextDue = nextDueOf(record.data);
  const facts = { ...record, when: describeAgo(record.occurredAt, today) };
  return nextDue ? { ...facts, due: describeDue(nextDue, today) } : facts;
}
