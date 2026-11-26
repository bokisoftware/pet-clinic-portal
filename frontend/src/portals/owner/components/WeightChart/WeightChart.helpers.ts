import { formatDayMonth } from '../../lib/dates';
import { formatKgChange } from '../../lib/weights';
import type { WeightPoint } from '../../lib/weights.types';

export function changeSince(latest: WeightPoint | undefined, previous: WeightPoint | undefined): string {
  if (!latest || !previous) return '';
  return `${formatKgChange(latest.kg - previous.kg)} since ${formatDayMonth(previous.at)}`;
}
