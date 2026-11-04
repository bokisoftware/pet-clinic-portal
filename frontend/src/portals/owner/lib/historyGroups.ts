import { dateTimeFormat } from '../../../lib/regional';
import type { HistoryGroup } from './historyGroups.types';
import { type AssistantConversation } from '../../../api/generated/portal';

const DAY_MS = 86_400_000;

function labelFor(updated: Date, startOfToday: number): string {
  const time = updated.getTime();
  if (time >= startOfToday) return 'Today';
  if (time >= startOfToday - DAY_MS) return 'Yesterday';
  if (time >= startOfToday - 7 * DAY_MS) return 'Previous 7 days';
  if (time >= startOfToday - 30 * DAY_MS) return 'Previous 30 days';
  return dateTimeFormat({ month: 'long', year: 'numeric' }).format(updated);
}

export function groupByAge<T extends Pick<AssistantConversation, 'updatedAt'>>(
  items: T[],
  now = new Date(),
): HistoryGroup<T>[] {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const groups: HistoryGroup<T>[] = [];
  for (const item of items) {
    const label = labelFor(new Date(item.updatedAt), start.getTime());
    const group = groups.find((existing) => existing.label === label);
    if (group) group.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}
