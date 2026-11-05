import { formatKgChange } from '../../lib/weights';
import { formatDayMonth } from '../../lib/dates';
import type { WeightPoint } from '../../lib/weights.types';
export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function changeSince(latest: WeightPoint | undefined, previous: WeightPoint | undefined): string {
  if (!latest || !previous) return '';
  return `${formatKgChange(latest.kg - previous.kg)} since ${formatDayMonth(previous.at)}`;
}
