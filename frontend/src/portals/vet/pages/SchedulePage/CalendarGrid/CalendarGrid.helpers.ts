import type { OpeningHours } from '../../../../../api/generated';
import { weekdayOf, toMinutes } from '../SchedulePage.helpers';

export function closedBands(hours: OpeningHours | undefined, date: string, start: number, end: number) {
  const span = hours?.[weekdayOf(date)];
  if (!span) return [{ from: start, to: end }];
  const bands = [];
  if (toMinutes(span.open) > start) bands.push({ from: start, to: toMinutes(span.open) });
  if (toMinutes(span.close) < end) bands.push({ from: toMinutes(span.close), to: end });
  return bands;
}
